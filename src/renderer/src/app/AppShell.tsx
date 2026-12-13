import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { useArchiveStore } from '@renderer/data/archive-store'
import { useAppUiStore } from '@renderer/ui/app-ui-store'
import { CharacterInspector } from '@renderer/features/inspector/CharacterInspector'
import { CreateCharacterOverlay } from '@renderer/features/create/CreateCharacterOverlay'
import { VaultGate } from '@renderer/features/vault/VaultGate'
import { SearchOverlay } from '@renderer/features/search/SearchOverlay'
import { LeftRail } from './LeftRail'
import { RightRail } from './RightRail'
import { StatusBar } from './StatusBar'
import { TopBar } from './TopBar'

export function AppShell(): React.JSX.Element {
  const boot = useArchiveStore((state) => state.boot)
  const status = useArchiveStore((state) => state.status)
  const snapshot = useArchiveStore((state) => state.snapshot)

  const location = useLocation()
  const hydrateSettings = useAppUiStore((state) => state.hydrateSettings)
  const uiBrightness = useAppUiStore((state) => state.uiBrightness)
  const isCreateOpen = useAppUiStore((state) => state.isCreateOpen)

  useEffect(() => {
    void boot()
  }, [boot])

  useEffect(() => {
    if (!snapshot) return
    hydrateSettings(snapshot.settings.settings)
  }, [snapshot, hydrateSettings])

  useEffect(() => {
    // 摘要只服务于星图上下文；离开星图时自动收起，避免盖住目录与详情页。
    if (!location.pathname.startsWith('/atlas')) {
      useAppUiStore.getState().closeInspector()
    }
  }, [location.pathname])

  useEffect(() => {
    // 亮度只作用于界面，保留最低可读性，避免 0 时整屏全黑。
    const scale = 0.35 + (uiBrightness / 100) * 0.65
    document.documentElement.style.setProperty('--ui-brightness', scale.toFixed(3))
  }, [uiBrightness])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return
      const ui = useAppUiStore.getState()
      if (ui.searchOpen) {
        ui.closeSearch()
        return
      }
      if (ui.isCreateOpen) {
        ui.closeCreate()
        return
      }
      if (ui.inspectorCharacterId) ui.closeInspector()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const showLoading =
    !snapshot && (status === 'idle' || status === 'checking-vault' || status === 'loading')

  return (
    <div className="app-stage" data-dim={uiBrightness < 100 ? 'true' : 'false'}>
      <div className="app-shell">
        <TopBar />

        <div className="shell-body">
          <LeftRail />

          <main className="shell-main">
            {snapshot ? <Outlet /> : null}

            {showLoading ? (
              <div className="shell-placeholder" role="status">
                <p className="shell-placeholder__title">正在读取本地资料库…</p>
                <p className="shell-placeholder__text">只读取你已打开的本地资料库，不访问网络。</p>
              </div>
            ) : null}

            <CharacterInspector />
            {isCreateOpen && snapshot ? <CreateCharacterOverlay /> : null}
          </main>

          <RightRail />
        </div>

        <StatusBar />
      </div>

      {!snapshot ? <VaultGate /> : null}
      <SearchOverlay />
    </div>
  )
}
