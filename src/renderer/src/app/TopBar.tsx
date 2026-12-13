import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { SCENE_CODES } from '@shared/contracts'
import { useAppUiStore } from '@renderer/ui/app-ui-store'
import { SearchIcon, SettingsIcon } from '@renderer/components/icons'
import { Breadcrumbs } from './Breadcrumbs'

export function TopBar(): React.JSX.Element {
  const { pathname } = useLocation()
  const viewMode = useAppUiStore((state) => state.viewMode)
  const setViewMode = useAppUiStore((state) => state.setViewMode)
  const atlasSceneCode = useAppUiStore((state) => state.atlasSceneCode)
  const realmMode = useAppUiStore((state) => state.realmMode)
  const toggleRealmMode = useAppUiStore((state) => state.toggleRealmMode)
  const musicMuted = useAppUiStore((state) => state.musicMuted)
  const openSearch = useAppUiStore((state) => state.openSearch)

  const [query, setQuery] = useState('')
  const searchRef = useRef<HTMLInputElement>(null)

  const onAtlasPage = pathname.startsWith('/atlas')
  const earthScene = atlasSceneCode === SCENE_CODES.realEarth3D

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'k') return
      event.preventDefault()
      searchRef.current?.focus()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <header className="top-bar">
      <Breadcrumbs />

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

        <button
          type="button"
          className={realmMode === 'dark' ? 'chip chip--active' : 'chip'}
          aria-pressed={realmMode === 'dark'}
          onClick={toggleRealmMode}
          title="暗宇宙是现实地点的镜像覆盖层，角色独立"
        >
          {realmMode === 'real' ? '现实' : '暗宇宙'}
        </button>

        <span className="chip" title="音乐模块后续接入；当前仅显示状态">
          {musicMuted ? '音乐 · 静音' : '音乐 · 待播放'}
        </span>

        <Link className="icon-button" to="/settings" aria-label="设置" title="设置">
          <SettingsIcon size={17} />
        </Link>
      </div>
    </header>
  )
}
