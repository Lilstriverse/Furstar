import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { SCENE_CODES } from '@shared/contracts'
import { useAppUiStore } from '@renderer/ui/app-ui-store'
import { isFourDSceneCode } from '@renderer/ui/scene-display'
import { FullscreenIcon, SearchIcon, SettingsIcon } from '@renderer/components/icons'
import { findCurrentTrack, useMusicStore } from '@renderer/features/music/music-store'
import { Breadcrumbs } from './Breadcrumbs'

interface TopBarProps {
  hidden?: boolean
}

export function TopBar({ hidden = false }: TopBarProps): React.JSX.Element {
  const { pathname } = useLocation()
  const viewMode = useAppUiStore((state) => state.viewMode)
  const setViewMode = useAppUiStore((state) => state.setViewMode)
  const atlasSceneCode = useAppUiStore((state) => state.atlasSceneCode)
  const realmMode = useAppUiStore((state) => state.realmMode)
  const toggleRealmMode = useAppUiStore((state) => state.toggleRealmMode)
  const musicMuted = useAppUiStore((state) => state.musicMuted)
  const musicLibrary = useMusicStore((state) => state.library)
  const currentPlaylistId = useMusicStore((state) => state.currentPlaylistId)
  const currentTrackId = useMusicStore((state) => state.currentTrackId)
  const openSearch = useAppUiStore((state) => state.openSearch)
  const enterAtlasImmersive = useAppUiStore((state) => state.enterAtlasImmersive)

  const [query, setQuery] = useState('')
  const searchRef = useRef<HTMLInputElement>(null)

  const onAtlasPage = pathname.startsWith('/atlas')
  const earthScene = atlasSceneCode === SCENE_CODES.realEarth3D
  const fourDScene = isFourDSceneCode(atlasSceneCode)
  const currentTrack = findCurrentTrack(musicLibrary, currentPlaylistId, currentTrackId)
  const musicLabel = musicMuted
    ? '音乐 · 静音'
    : currentTrack
      ? `音乐 · ${currentTrack.title}`
      : '音乐 · 未播放'

  useEffect(() => {
    if (hidden) return
    const onKeyDown = (event: KeyboardEvent): void => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'k') return
      event.preventDefault()
      searchRef.current?.focus()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [hidden])

  return (
    <header className="top-bar" hidden={hidden}>
      <Breadcrumbs hidden={hidden} />

      <form
        className="global-search"
        role="search"
        onSubmit={(event) => {
          event.preventDefault()
          openSearch(query.trim())
        }}
      >
        <SearchIcon size={15} />
        <input
          ref={searchRef}
          className="global-search__input"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="搜索角色、物种、地点、故事…"
          aria-label="全局搜索"
          spellCheck={false}
        />
        <span className="global-search__hint">⌘K</span>
      </form>

      <div className="top-bar__actions">
        <div className="segmented" role="group" aria-label="视图类型">
          <button
            type="button"
            className="segmented__option"
            aria-pressed={viewMode === '3d'}
            onClick={() => setViewMode('3d')}
            disabled={!onAtlasPage}
            title={onAtlasPage ? '3D 视图' : '视图切换只在星图页面可用'}
          >
            3D
          </button>
          <button
            type="button"
            className="segmented__option"
            aria-pressed={viewMode === '2d'}
            onClick={() => setViewMode('2d')}
            disabled={!onAtlasPage || earthScene}
            title={
              earthScene
                ? '地球 3D 固定使用 3D 视图'
                : onAtlasPage
                  ? '2D 俯视图（仅支持二维的场景可用）'
                  : '视图切换只在星图页面可用'
            }
          >
            2D
          </button>
        </div>

        {onAtlasPage ? (
          <button
            type="button"
            className="chip top-bar__immersive"
            onClick={enterAtlasImmersive}
            aria-label="沉浸星图"
            title="沉浸星图"
          >
            <FullscreenIcon size={14} />
            <span>沉浸星图</span>
          </button>
        ) : null}

        {fourDScene ? (
          <span className="chip chip--active" title="四维宇宙使用独立宇宙层，不支持暗宇宙主题">
            四维宇宙
          </span>
        ) : (
          <button
            type="button"
            className={realmMode === 'dark' ? 'chip chip--active' : 'chip'}
            aria-pressed={realmMode === 'dark'}
            onClick={toggleRealmMode}
            title="暗宇宙是现实地点的镜像覆盖层，角色独立"
          >
            {realmMode === 'real' ? '现实' : '暗宇宙'}
          </button>
        )}

        <span
          className={currentTrack && !musicMuted ? 'chip chip--active' : 'chip'}
          title={currentTrack ? `当前曲目：${currentTrack.title}` : '当前歌单暂无曲目'}
        >
          {musicLabel}
        </span>

        <Link className="icon-button" to="/settings" aria-label="设置" title="设置">
          <SettingsIcon size={17} />
        </Link>
      </div>
    </header>
  )
}
