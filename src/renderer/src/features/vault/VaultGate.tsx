import { useState } from 'react'
import { useArchiveStore } from '@renderer/data/archive-store'
import { describeArchiveError, shortVaultLabel } from '@renderer/data/ipc/furstar-client'
import { pickDirectory } from '@renderer/data/ipc/furstar-services'
import { SparkIcon } from '@renderer/components/icons'

type GateStep = 'idle' | 'create-name'

/**
 * Vault Gate：未打开资料库时全屏阻断业务页面。
 * 启动只读取 app.info / vault.status，绝不自动打开任何资料库。
 */
export function VaultGate(): React.JSX.Element {
  const status = useArchiveStore((state) => state.status)
  const storeError = useArchiveStore((state) => state.error)
  const appInfo = useArchiveStore((state) => state.appInfo)
  const vaultStatus = useArchiveStore((state) => state.vaultStatus)
  const dataSource = useArchiveStore((state) => state.dataSource)
  const openVault = useArchiveStore((state) => state.openVault)
  const createVault = useArchiveStore((state) => state.createVault)

  const [busy, setBusy] = useState(false)
  const [localError, setLocalError] = useState<{ message: string; code: string } | null>(null)
  const [step, setStep] = useState<GateStep>('idle')
  const [createTarget, setCreateTarget] = useState<string | null>(null)
  const [createName, setCreateName] = useState('')

  const isDevelopment = appInfo?.vault.mode === 'development'
  const testVaultPath = appInfo?.vault.testVaultPath ?? null
  const loading = busy || status === 'loading'
  const errorView = localError ?? (storeError ? describeArchiveError(storeError) : null)

  const run = async (task: () => Promise<void>): Promise<void> => {
    setBusy(true)
    setLocalError(null)
    try {
      await task()
    } catch (error) {
      setLocalError(describeArchiveError(error))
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

  const handlePickCreateTarget = (): void => {
    void run(async () => {
      const path = await pickDirectory('create')
      if (!path) return
      setCreateTarget(path)
      setStep('create-name')
    })
  }

  const handleConfirmCreate = (): void => {
    if (!createTarget) return
    void run(async () => {
      await createVault(createTarget, createName.trim() || undefined)
      setStep('idle')
      setCreateTarget(null)
      setCreateName('')
    })
  }

  const handleOpenTest = (): void => {
    if (!testVaultPath) return
    void run(async () => {
      await openVault(testVaultPath)
    })
  }

  const handleRetry = (): void => {
    setLocalError(null)
    void run(async () => {
      await useArchiveStore.getState().boot()
    })
  }

  return (
    <div className="vault-gate" role="dialog" aria-modal="true" aria-label="打开资料库">
      <div className="vault-gate__panel">
        <div className="vault-gate__brand">
          <SparkIcon size={22} />
          <span>Furstar</span>
        </div>

        <h1 className="vault-gate__title">打开本地资料库</h1>
        <p className="vault-gate__text">
          Furstar 完全离线，只读取你选择的本地资料库。启动时不会自动打开任何资料库，也不会访问网络。
        </p>

        {status === 'checking-vault' && !appInfo ? (
          <p className="vault-gate__status" role="status">
            正在检查资料库状态…
          </p>
        ) : null}

        {loading ? (
          <p className="vault-gate__status" role="status">
            正在打开资料库…
          </p>
        ) : null}

        {errorView ? (
          <div className="vault-gate__error" role="alert">
            <p className="vault-gate__error-message">{errorView.message}</p>
            <p className="vault-gate__error-code">错误码：{errorView.code}</p>
            <button type="button" className="btn btn--sm" onClick={handleRetry} disabled={loading}>
              重试
            </button>
          </div>
        ) : null}

        {step === 'idle' ? (
          <div className="vault-gate__actions">
            <button
              type="button"
              className="btn btn--primary"
              onClick={handleOpen}
              disabled={loading}
            >
              打开资料库
            </button>
            <button
              type="button"
              className="btn"
              onClick={handlePickCreateTarget}
              disabled={loading}
            >
              新建资料库
            </button>
            {isDevelopment && testVaultPath ? (
              <button
                type="button"
                className="btn btn--ghost"
                onClick={handleOpenTest}
                disabled={loading}
                title={testVaultPath}
              >
                打开测试资料库
              </button>
            ) : null}
          </div>
        ) : (
          <div className="vault-gate__create">
            <p className="vault-gate__create-target">
              目标位置：<strong>{createTarget ? shortVaultLabel(createTarget) : ''}</strong>
            </p>
            <label className="field">
              <span className="field__label">资料库显示名</span>
              <input
                className="input"
                value={createName}
                onChange={(event) => setCreateName(event.target.value)}
                placeholder="例如：我的 Furstar 资料库"
                maxLength={80}
              />
            </label>
            <div className="vault-gate__create-actions">
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => {
                  setStep('idle')
                  setCreateTarget(null)
                }}
                disabled={loading}
              >
                取消
              </button>
              <button
                type="button"
                className="btn btn--primary"
                onClick={handleConfirmCreate}
                disabled={loading}
              >
                创建并打开
              </button>
            </div>
          </div>
        )}

        <p className="vault-gate__footnote">
          {dataSource === 'mock'
            ? '当前为离线演示数据：没有检测到本地资料库接口。'
            : isDevelopment
              ? '开发模式只允许打开 FurstarTestVault；真实资料库需要在正式包中打开。'
              : '打开真实资料库前，请确认你已经有系统级备份。'}
          {vaultStatus && vaultStatus.open
            ? ` 当前资料库：${shortVaultLabel(vaultStatus.vaultPath)}`
            : ''}
        </p>
      </div>
    </div>
  )
}
