import type { AppInfo, NativeModuleCapabilities } from '../../shared/contracts/app'
import { APP_SHELL, CONTRACT_VERSION } from '../../shared/contracts/constants'
import { TEST_VAULT_ROOT, vaultAccessMode } from './vault/paths'
import type { VaultService } from './vault/vault-service'

export interface AppInfoRuntime {
  version: string
  electron: string
  chrome: string
  node: string
  capabilities: NativeModuleCapabilities
}

/**
 * `AppInfo.vault` 只是当前打开状态的投影：不读取磁盘、不自动打开任何资料库，
 * 启动后 `configured` 恒为 false，直到用户显式 `vault.open` / `vault.create`。
 */
export function buildAppInfo(vault: VaultService, runtime: AppInfoRuntime): AppInfo {
  const status = vault.status()
  const mode = vaultAccessMode()

  return {
    name: 'Furstar',
    version: runtime.version,
    electron: runtime.electron,
    chrome: runtime.chrome,
    node: runtime.node,
    contractVersion: CONTRACT_VERSION,
    stage: {
      designWidth: APP_SHELL.DESIGN_WIDTH,
      designHeight: APP_SHELL.DESIGN_HEIGHT,
      aspectRatio: APP_SHELL.ASPECT_RATIO
    },
    capabilities: runtime.capabilities,
    vault: {
      configured: status.open,
      path: status.open ? status.vaultPath : null,
      mode,
      testVaultPath: mode === 'development' ? TEST_VAULT_ROOT : null
    }
  }
}
