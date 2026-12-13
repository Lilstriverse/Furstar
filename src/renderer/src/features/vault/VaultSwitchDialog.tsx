import { useState } from 'react'
import { useArchiveStore } from '@renderer/data/archive-store'
import { describeArchiveError, shortVaultLabel } from '@renderer/data/ipc/furstar-client'
import { pickDirectory } from '@renderer/data/ipc/furstar-services'
import { CloseIcon } from '@renderer/components/icons'

interface VaultSwitchDialogProps {
  onClose: () => void
}

/**
 * 切换资料库：先确认，再重新选择目录。
 * 成功后由 store 清空旧快照与图片缓存并重新加载。
 */
export function VaultSwitchDialog({ onClose }: VaultSwitchDialogProps): React.JSX.Element {
  const vaultStatus = useArchiveStore((state) => state.vaultStatus)
  const appInfo = useArchiveStore((state) => state.appInfo)
  const openVault = useArchiveStore((state) => state.openVault)
  const createVault = useArchiveStore((state) => state.createVault)

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<{ message: string; code: string } | null>(null)

  const testVaultPath = appInfo?.vault.testVaultPath ?? null
  const isDevelopment = appInfo?.vault.mode === 'development'

  const run = async (task: () => Promise<void>): Promise<void> => {
    setBusy(true)
    setError(null)
    try {
      await task()
      onClose()
    } catch (switchError) {
      setError(describeArchiveError(switchError))
    } finally {
      setBusy(false)
    }
  }

  const handleOpen = (): void => {
    void run(async () => {
      const path = await pickDirectory('open')
      if (!path) return
      await openVault(path)
    })
  }

  const handleCreate = (): void => {
    void run(async () => {
      const path = await pickDirectory('create')
      if (!path) return
      await createVault(path)
    })
  }

  const handleTest = (): void => {
    if (!testVaultPath) return
    void run(async () => {
      await openVault(testVaultPath)
    })
  }

  return (
    <div className="overlay" role="presentation">
      <div
        className="overlay__panel overlay__panel--compact"
        role="dialog"
        aria-modal="true"
        aria-labelledby="vault-switch-title"
      >
        <header className="overlay__header">
          <div>
            <h2 className="overlay__title" id="vault-switch-title">
              切换资料库
            </h2>
            <p className="overlay__subtitle">
              当前：
              {vaultStatus?.open ? shortVaultLabel(vaultStatus.vaultPath) : '未打开'}
            </p>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={onClose}
            aria-label="关闭切换资料库"
            title="关闭"
          >
            <CloseIcon size={16} />
          </button>
        </header>

        <div className="overlay__body overlay__body--stack">
          <p className="field__hint">
            切换会关闭当前资料库，并清空界面快照与图片缓存；未保存的编辑需要先保存。
          </p>

          {error ? (
            <p className="create-form__error" role="alert">
              {error.message}（{error.code}）
            </p>
          ) : null}

          <div className="vault-gate__actions">
            <button type="button" className="btn btn--primary" onClick={handleOpen} disabled={busy}>
              选择已有资料库
            </button>
            <button type="button" className="btn" onClick={handleCreate} disabled={busy}>
              新建资料库
            </button>
            {isDevelopment && testVaultPath ? (
              <button type="button" className="btn btn--ghost" onClick={handleTest} disabled={busy}>
                打开测试资料库
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  )
}
