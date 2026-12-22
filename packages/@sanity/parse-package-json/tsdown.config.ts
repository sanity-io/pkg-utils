import {defineConfig} from '@sanity/tsdown-config'
import type {UserConfig} from 'tsdown'

const config: Promise<UserConfig> = defineConfig({
  tsconfig: 'tsconfig.dist.json',
  platform: 'node',
})

export default config
