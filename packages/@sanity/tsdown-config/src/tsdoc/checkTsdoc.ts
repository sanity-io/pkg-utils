import {existsSync, mkdirSync, mkdtempSync, rmSync} from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {
  Extractor,
  ExtractorConfig,
  ExtractorLogLevel,
  type ExtractorMessage,
} from '@microsoft/api-extractor'
// The JS compiler API is loaded from the official `@typescript/typescript6` compat package
// instead of the `typescript` peer dependency, as TypeScript 7 (the Go-native compiler) no longer
// ships it
import ts from '@typescript/typescript6'
import {createApiExtractorConfig} from './createApiExtractorConfig.ts'
import {createTSDocConfig} from './createTSDocConfig.ts'
import {getExtractMessagesConfig} from './getExtractMessagesConfig.ts'
import {collectSynthesizedNamespaceWrappers} from './synthesizedNamespaces.ts'
import type {ApiReportEntry, PackageTsdocOptions} from './types.ts'

/** @public */
export interface CheckTsdocLogger {
  log: (...args: unknown[]) => void
  warn: (...args: unknown[]) => void
  error: (...args: unknown[]) => void
}

/** @public */
export interface CheckTsdocOptions extends PackageTsdocOptions {
  /** Package root (directory containing `package.json`). */
  cwd: string
  /**
   * Absolute paths to the entry `.d.ts` / `.d.mts` / `.d.cts` files to check.
   * JS-only entries with no declarations are skipped automatically when listed.
   */
  entryDtsFiles?: string[]
  /** Declaration per export. Required for API reports. */
  apiReportEntries?: ApiReportEntry[]
  /**
   * Write API reports instead of comparing them. Enable it for one run only, for example with
   * `updateApiReport: process.env['UPDATE_API_REPORT'] === '1'`.
   * @defaultValue false
   */
  updateApiReport?: boolean
  /**
   * Path to the tsconfig used for the build, relative to `cwd` or absolute.
   * @defaultValue `'tsconfig.json'`
   */
  tsconfig?: string
  /**
   * Directory of distributed files (used for API Extractor's path mapping). Defaults to the
   * common parent of `entryDtsFiles`, or `dist` under `cwd` when the list is empty.
   */
  outDir?: string
  /**
   * When provided, messages are printed through this logger. Errors throw after reporting so
   * callers (and tsdown's `build:done` hook) fail the build.
   */
  logger?: CheckTsdocLogger
}

/** @public */
export interface CheckTsdocResult {
  messages: ExtractorMessage[]
  errorCount: number
  warningCount: number
}

function declarationChecks({
  apiReport,
  apiReportEntries,
  entryDtsFiles = [],
}: CheckTsdocOptions): {dtsFile: string; reportFileName?: string}[] {
  if (!apiReport) {
    const files = apiReportEntries
      ? new Set([...entryDtsFiles, ...apiReportEntries.map(({dtsFile}) => dtsFile)])
      : entryDtsFiles
    return Array.from(files, (dtsFile) => ({dtsFile}))
  }
  if (!apiReportEntries) throw new Error('API reports require apiReportEntries')
  const reports = new Map<string, string>()
  const remaining = new Set(entryDtsFiles)
  const checks: {dtsFile: string; reportFileName?: string}[] = []
  for (const {exportPath, dtsFile} of apiReportEntries) {
    if (exportPath !== '.' && !exportPath.startsWith('./')) {
      throw new Error(`Invalid API report export path: ${exportPath}`)
    }
    const suffix =
      exportPath === '.'
        ? ''
        : `.${encodeURIComponent(exportPath.slice(2)).replaceAll('_', '%5F').replaceAll('%2F', '_').replaceAll('*', '%2A')}`
    const reportFileName = `<unscopedPackageName>${suffix}.api.md`
    const key = reportFileName.toLowerCase()
    if (reports.has(key)) {
      throw new Error(`API report collision: ${reports.get(key)} and ${exportPath}`)
    }
    reports.set(key, exportPath)
    if (!existsSync(dtsFile)) {
      throw new Error(`API report for ${exportPath}: declaration file not found: ${dtsFile}`)
    }
    checks.push({dtsFile, reportFileName})
    remaining.delete(dtsFile)
  }
  if (!checks.some(({reportFileName}) => reportFileName)) {
    throw new Error('API reports enabled but no export resolved to a declaration')
  }
  for (const dtsFile of remaining) checks.push({dtsFile})
  return checks
}

/**
 * Run `@microsoft/api-extractor` against the given entry declaration files to check that TSDoc
 * tags are valid and release tags are correct. Import from `@sanity/tsdown-config/tsdoc`.
 * @public
 */
export async function checkTsdoc(options: CheckTsdocOptions): Promise<CheckTsdocResult> {
  const {
    cwd,
    apiReport,
    updateApiReport = false,
    bundledPackages,
    customTags = [],
    rules = {},
    logger,
    outDir: outDirOption,
  } = options

  const checks = declarationChecks(options)

  const tsconfigPath = path.resolve(cwd, options.tsconfig || 'tsconfig.json')
  const tsconfig = loadTSConfig({cwd, tsconfigPath})
  // api-extractor needs a `compilerOptions.outDir` for its path mapping; tsdown does not, so
  // fall back to the configured outDir / dist folder when the tsconfig leaves it unset
  const outDir =
    tsconfig?.options.outDir ??
    (outDirOption ? path.resolve(cwd, outDirOption) : undefined) ??
    commonParentDir(checks.map(({dtsFile}) => dtsFile)) ??
    path.resolve(cwd, 'dist')

  const tsdocConfigFile = await createTSDocConfig({customTags})
  const messagesConfig = getExtractMessagesConfig({rules})
  const allMessages: ExtractorMessage[] = []

  const changed: string[] = []
  const reportFolder = path.resolve(
    cwd,
    (typeof apiReport === 'object' && apiReport.reportFolder) || 'etc',
  )
  const reportTempFolder = apiReport
    ? mkdtempSync(path.join(os.tmpdir(), 'api-report-'))
    : undefined
  try {
    if (apiReport && updateApiReport) mkdirSync(reportFolder, {recursive: true})
    for (const {dtsFile, reportFileName} of checks) {
      if (!existsSync(dtsFile)) continue

      // The declaration bundling pass synthesizes `declare namespace <name>_exports` wrappers
      // for namespace re-exports and loses the doc comment of the re-export statement, so the
      // wrappers can never carry a release tag — `ae-missing-release-tag` skips them.
      // https://github.com/sanity-io/pkg-utils/issues/3281
      const synthesizedWrappers = collectSynthesizedNamespaceWrappers(dtsFile)
      const relativeDtsPath = path.relative(outDir, dtsFile)
      const extractorConfig = ExtractorConfig.prepare({
        configObject: createApiExtractorConfig({
          apiReport: reportFileName
            ? {enabled: true, reportFileName, reportFolder, reportTempFolder}
            : undefined,
          bundledPackages,
          distPath: outDir,
          dtsFile,
          filePath: relativeDtsPath,
          messages: messagesConfig,
          projectFolder: cwd,
          mainEntryPointFilePath: dtsFile,
          tsconfig: tsconfig ?? {options: {}},
          tsconfigPath,
        }),
        configObjectFullPath: undefined,
        tsdocConfigFile,
        packageJsonFullPath: path.resolve(cwd, 'package.json'),
      })

      const result = Extractor.invoke(extractorConfig, {
        localBuild: !reportFileName || updateApiReport,
        showVerboseMessages: true,
        messageCallback(message: ExtractorMessage) {
          message.handled = true
          if (isSynthesizedNamespaceWrapperMessage(message, synthesizedWrappers)) return
          allMessages.push(message)
        },
      })
      if (reportFileName && !updateApiReport && result.apiReportChanged) {
        changed.push(path.join(reportFolder, extractorConfig.reportConfigs[0]!.fileName))
      }
    }
  } finally {
    if (reportTempFolder) rmSync(reportTempFolder, {recursive: true, force: true})
  }

  const warnings = allMessages.filter((msg) => msg.logLevel === ExtractorLogLevel.Warning)
  const errors = allMessages.filter((msg) => msg.logLevel === ExtractorLogLevel.Error)

  if (logger) {
    reportMessages(cwd, logger, warnings, errors)
  }

  const failures: string[] = []
  if (errors.length) {
    failures.push(
      `TSDoc/release-tag check failed with ${errors.length} error${errors.length === 1 ? '' : 's'}`,
    )
  }
  if (changed.length) failures.push(`API reports missing or changed:\n${changed.join('\n')}`)
  if (failures.length) throw new Error(failures.join('\n'))

  return {
    messages: allMessages,
    errorCount: errors.length,
    warningCount: warnings.length,
  }
}

function loadTSConfig(options: {
  cwd: string
  tsconfigPath: string
}): ReturnType<typeof ts.parseJsonConfigFileContent> | undefined {
  const {cwd, tsconfigPath} = options
  // Resolve a relative name from `cwd` (e.g. `tsconfig.dist.json`); an absolute path is kept.
  let configPath: string | undefined
  if (path.isAbsolute(tsconfigPath)) {
    configPath = tsconfigPath
  } else {
    // oxlint-disable-next-line unbound-method
    configPath = ts.findConfigFile(cwd, ts.sys.fileExists, tsconfigPath)
  }
  if (!configPath || !existsSync(configPath)) return undefined
  // oxlint-disable-next-line unbound-method
  const configFile = ts.readConfigFile(configPath, ts.sys.readFile)
  // Relative `extends`/`include`/`paths` are resolved from the tsconfig's directory, not `cwd`
  return ts.parseJsonConfigFileContent(configFile.config, ts.sys, path.dirname(configPath))
}

/** The quoted symbol name leading api-extractor's `ae-missing-release-tag` message text. */
const RE_MISSING_RELEASE_TAG_SYMBOL = /^"([^"]+)" is part of the package's API/

/**
 * Whether a message is an `ae-missing-release-tag` complaint about a namespace wrapper the
 * declaration bundling pass synthesized (which userland can never tag). The flagged symbol is
 * only identifiable through the message text: api-extractor quotes the local name of the
 * declaration, and attaches no structured properties (its source location maps through
 * `.d.ts.map` files, often landing on an unrelated source position).
 */
function isSynthesizedNamespaceWrapperMessage(
  message: ExtractorMessage,
  synthesizedWrappers: Set<string>,
): boolean {
  if (synthesizedWrappers.size === 0 || message.messageId !== 'ae-missing-release-tag') {
    return false
  }
  const symbolName = RE_MISSING_RELEASE_TAG_SYMBOL.exec(message.text)?.[1]
  return symbolName !== undefined && synthesizedWrappers.has(symbolName)
}

function commonParentDir(files: string[]): string | undefined {
  if (files.length === 0) return undefined
  let dir = path.dirname(files[0]!)
  for (const file of files.slice(1)) {
    while (dir !== path.dirname(dir) && !file.startsWith(dir + path.sep) && file !== dir) {
      dir = path.dirname(dir)
    }
  }
  return dir
}

function reportMessages(
  cwd: string,
  logger: CheckTsdocLogger,
  warnings: ExtractorMessage[],
  errors: ExtractorMessage[],
): void {
  if (warnings.length) {
    logger.log()
  }

  for (const msg of warnings) {
    if (msg.messageId === 'TS6307') {
      // Ignore this warning:
      // > TS6307: <filename> is not in project file list.
      // > Projects must list all files or use an 'include' pattern.
      continue
    }
    const sourceFilePath = msg.sourceFilePath && path.relative(cwd, msg.sourceFilePath)
    logger.warn(
      `${sourceFilePath || '?'}:${msg.sourceFileLine}:${msg.sourceFileColumn} - warning ${msg.messageId}\n${msg.text}\n`,
    )
  }

  if (!warnings.length && errors.length) {
    logger.log()
  }

  for (const msg of errors) {
    const sourceFilePath = msg.sourceFilePath && path.relative(cwd, msg.sourceFilePath)
    logger.error(
      `${sourceFilePath || '?'}:${msg.sourceFileLine}:${msg.sourceFileColumn} - error ${msg.messageId}\n${msg.text}\n`,
    )
  }
}
