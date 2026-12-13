import type { CONTRACT_VERSION } from './constants'

export interface NativeModuleCapabilities {
  /** better-sqlite3 在 Electron 主进程中实际打开、写入并读取成功 */
  sqlite: boolean
  /** sharp 在 Electron 主进程中实际完成一次图片编码 */
  sharp: boolean
}

export interface AppInfo {
  name: 'Furstar'
  version: string
  electron: string
  chrome: string
  node: string
  contractVersion: typeof CONTRACT_VERSION
  stage: {
    designWidth: number
    designHeight: number
    aspectRatio: number
  }
  capabilities: NativeModuleCapabilities
  vault: {
    /** 是否已打开资料库；启动时为 false，不会自动打开。 */
    configured: boolean
    path: string | null
    /** development 只允许 FurstarTestVault；production 允许用户选择真实资料库。 */
    mode: 'development' | 'production'
    /** 仅 development 非空，供测试资料库快捷入口使用。 */
    testVaultPath: string | null
  }
}
