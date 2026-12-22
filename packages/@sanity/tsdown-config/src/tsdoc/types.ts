/**
 * Log level for a TSDoc / API Extractor rule.
 * @public
 */
export type PackageTsdocRuleLevel = 'error' | 'warn' | 'info' | 'off'

/**
 * A custom TSDoc tag definition, forwarded to `@microsoft/tsdoc-config`.
 * @public
 */
export interface PackageTsdocCustomTag {
  name: string
  syntaxKind: 'block' | 'modifier'
  allowMultiple?: boolean
}

/**
 * The declaration file an API report is generated from, keyed by its `package.json#exports` path.
 * @public
 */
export interface ApiReportEntry {
  /** `.` or a subpath such as `./foo/bar`. */
  exportPath: string
  /** Absolute path to the declaration file. */
  dtsFile: string
}

/**
 * Options for the `tsdoc` option: the `@microsoft/api-extractor` powered TSDoc and release-tag
 * checking that runs after the build (via tsdown's `build:done` hook).
 * @public
 */
export interface PackageTsdocOptions {
  /**
   * Compare an API report per export with the committed files in `etc`, or in the given
   * package-relative or absolute `reportFolder`. Reports list every exported declaration,
   * including `@internal`, `@alpha` and `@beta` items.
   * @defaultValue false
   */
  apiReport?: boolean | {reportFolder?: string}
  /**
   * Packages whose types should be treated as part of this project (API Extractor's
   * `bundledPackages`). Usually inferred from `deps.alwaysBundle` string entries; pass
   * explicitly when the check needs a richer list (e.g. non-external `devDependencies`).
   */
  bundledPackages?: string[]
  customTags?: PackageTsdocCustomTag[]
  rules?: {
    'ae-incompatible-release-tags'?: PackageTsdocRuleLevel
    'ae-internal-missing-underscore'?: PackageTsdocRuleLevel
    'ae-missing-release-tag'?: PackageTsdocRuleLevel
    'tsdoc-link-tag-unescaped-text'?: PackageTsdocRuleLevel
    'tsdoc-undefined-tag'?: PackageTsdocRuleLevel
    'tsdoc-unsupported-tag'?: PackageTsdocRuleLevel
  }
}
