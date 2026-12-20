import { useEffect } from 'react'
import { useAppUiStore } from '@renderer/ui/app-ui-store'
import { useArchiveStore } from '@renderer/data/archive-store'
import { shortVaultLabel } from '@renderer/data/ipc/furstar-client'

function vaultLabel(vaultPath: string): string {
  return shortVaultLabel(vaultPath)
}

interface StatusBarProps {
  hidden?: boolean
}

export function StatusBar({ hidden = false }: StatusBarProps): React.JSX.Element {
  const toast = useAppUiStore((state) => state.toast)
  const dismissToast = useAppUiStore((state) => state.dismissToast)
  const dataSource = useArchiveStore((state) => state.dataSource)
  const status = useArchiveStore((state) => state.status)
  const vaultStatus = useArchiveStore((state) => state.vaultStatus)

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => dismissToast(), 6000)
    return () => window.clearTimeout(timer)
  }, [toast, dismissToast])

  const vaultOpen = Boolean(vaultStatus?.open)
  const isTestVault = vaultOpen && vaultStatus?.vaultPath.includes('FurstarTestVault')

  const hint = ((): string => {
    if (dataSource === 'mock') return '离线演示 · 未连接资料库'
    if (status === 'checking-vault') return '正在检查资料库…'
    if (status === 'error') return '资料库读取失败'
    if (!vaultOpen) return '未打开资料库'
    return `${isTestVault ? '测试资料库' : '资料库'} · ${vaultLabel(vaultStatus?.vaultPath ?? '')}`
  })()

  return (
    <footer className="status-bar" hidden={hidden}>
      <span
        className={
          toast ? 'status-bar__message status-bar__message--active' : 'status-bar__message'
        }
        role="status"
        aria-live="polite"
        title={toast?.text}
      >
        {toast ? toast.text : '就绪'}
      </span>
      <span className="status-bar__hint">{hint}</span>
    </footer>
  )
}
