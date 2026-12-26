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
import { ImmersiveExit } from './ImmersiveExit'
import { GlobalMusicPlayer } from '@renderer/features/music/GlobalMusicPlayer'
import { useMusicStore } from '@renderer/features/music/music-store'

export function AppShell(): React.JSX.Element {
  const boot = useArchiveStore((state) => state.boot)
  const status = useArchiveStore((state) => state.status)
  const snapshot = useArchiveStore((state) => state.snapshot)
  const vaultEpoch = useArchiveStore((state) => state.vaultEpoch)

  const location = useLocation()
  const hydrateSettings = useAppUiStore((state) => state.hydrateSettings)
  const uiBrightness = useAppUiStore((state) => state.uiBrightness)
  const isCreateOpen = useAppUiStore((state) => state.isCreateOpen)
  const atlasImmersive = useAppUiStore((state) => state.atlasImmersive)
  const createTarget = useAppUiStore((state) => state.createTarget)

  useEffect(() => {
    void boot()
  }, [boot])

  useEffect(() => {
    if (!snapshot) return
    hydrateSettings(snapshot.settings.settings)
  }, [snapshot, hydrateSettings])

  useEffect(() => {
    // 切换资料库时立刻清空旧曲库与当前音频源。
    useMusicStore.getState().resetForVault()
  }, [vaultEpoch])

  useEffect(() => {
    if (!snapshot) return
    void useMusicStore.getState().initializeFromVault(vaultEpoch, snapshot.settings.settings)
  }, [snapshot, vaultEpoch])

  useEffect(() => {
    // 摘要只服务于星图上下文；离开星图时自动收起，并退出沉浸模式。
    if (!location.pathname.startsWith('/atlas')) {
      const ui = useAppUiStore.getState()
      ui.closeInspector()
      if (ui.atlasImmersive) ui.exitAtlasImmersive()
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
      if (ui.isCreateOpen) {
        ui.closeCreate()
        return
      }
      if (ui.placementMode) {
        ui.cancelPlacementMode()
        return
      }
      if (ui.atlasImmersive) {
        ui.exitAtlasImmersive()
        return
      }
      if (ui.searchOpen) {
        ui.closeSearch()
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
    <div
      className={atlasImmersive ? 'app-stage app-stage--immersive' : 'app-stage'}
      data-dim={uiBrightness < 100 ? 'true' : 'false'}
      data-atlas-immersive={atlasImmersive ? 'true' : 'false'}
    >
      <div className={atlasImmersive ? 'app-shell app-shell--immersive' : 'app-shell'}>
        <TopBar hidden={atlasImmersive} />

        <div className="shell-body">
          <LeftRail hidden={atlasImmersive} />

          <main className="shell-main">
            {snapshot ? <Outlet /> : null}

            {showLoading ? (
              <div className="shell-placeholder" role="status">
                <p className="shell-placeholder__title">正在读取本地资料库…</p>
                <p className="shell-placeholder__text">只读取你已打开的本地资料库，不访问网络。</p>
              </div>
            ) : null}

            <CharacterInspector />
            {isCreateOpen && snapshot ? (
              <CreateCharacterOverlay
                key={
                  createTarget
                    ? `${createTarget.placeId}:${createTarget.sceneCode}:${JSON.stringify(createTarget.coordinate)}`
                    : 'no-target'
                }
              />
            ) : null}
          </main>

          <RightRail hidden={atlasImmersive} />
        </div>

        <StatusBar hidden={atlasImmersive} />
      </div>

      <ImmersiveExit />
      {!snapshot ? <VaultGate /> : null}
      <SearchOverlay />
      <GlobalMusicPlayer />
    </div>
  )
}
