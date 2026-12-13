import { SCENE_CODES, type SceneCode } from '@shared/contracts'
import { Link, useLocation } from 'react-router-dom'
import { findCharacterRow } from '@renderer/data/archive-view'
import { useCharacterRows } from '@renderer/data/use-archive-data'
import { useAppUiStore } from '@renderer/ui/app-ui-store'
import type { AtlasViewMode } from '@renderer/ui/view-mode'

interface Crumb {
  label: string
  to?: string
}

/** 星图场景的简短面包屑文案；2D 视图始终显示“太阳系 2D”。 */
function resolveAtlasSceneLabel(sceneCode: SceneCode, viewMode: AtlasViewMode): string {
  if (sceneCode === SCENE_CODES.realEarth3D) return '地球 3D'
  if (sceneCode === SCENE_CODES.realSolarSystem2D || viewMode === '2d') return '太阳系 2D'
  if (sceneCode === SCENE_CODES.fourDOverview2D) return '四维宇宙 2D'
  if (sceneCode === SCENE_CODES.fourDOverview3D) return '四维宇宙 3D'
  return '太阳系 3D'
}

function resolveCrumbs(
  pathname: string,
  realmLabel: string,
  sceneLabel: string,
  characterName: string | null
): Crumb[] {
  if (pathname.startsWith('/archive')) {
    return [{ label: '资料库', to: '/library' }, { label: '角色目录' }]
  }
  if (pathname.startsWith('/characters/')) {
    return [
      { label: '资料库', to: '/library' },
      { label: '角色目录', to: '/archive' },
      { label: characterName ?? '角色资料' }
    ]
  }
  if (pathname.startsWith('/relationships')) {
    return [{ label: '资料库', to: '/library' }, { label: '关系图' }]
  }
  if (pathname.startsWith('/settings')) {
    return [{ label: '设置' }]
  }
  if (pathname.startsWith('/library')) {
    return [{ label: '资料库' }]
  }
  return [{ label: realmLabel }, { label: sceneLabel }]
}

export function Breadcrumbs(): React.JSX.Element {
  const pathname = useLocation().pathname
  const realmMode = useAppUiStore((state) => state.realmMode)
  const atlasSceneCode = useAppUiStore((state) => state.atlasSceneCode)
  const viewMode = useAppUiStore((state) => state.viewMode)
  const rows = useCharacterRows()

  const characterId = pathname.startsWith('/characters/')
    ? decodeURIComponent(pathname.slice('/characters/'.length))
    : null
  const characterName = characterId
    ? (findCharacterRow(rows, characterId)?.character.name ?? null)
    : null
  const sceneLabel = resolveAtlasSceneLabel(atlasSceneCode, viewMode)
  const realmLabel = realmMode === 'real' ? '现实宇宙' : '暗宇宙'

  const crumbs = resolveCrumbs(pathname, realmLabel, sceneLabel, characterName)

  return (
    <nav className="breadcrumbs" aria-label="面包屑">
      {crumbs.map((crumb, index) => {
        const isLast = index === crumbs.length - 1
        return (
          <span key={`${crumb.label}-${index}`} className="breadcrumbs__group">
            {crumb.to && !isLast ? (
              <Link className="breadcrumbs__item" to={crumb.to}>
                {crumb.label}
              </Link>
            ) : (
              <span
                className={
                  isLast ? 'breadcrumbs__item breadcrumbs__item--current' : 'breadcrumbs__item'
                }
                aria-current={isLast ? 'page' : undefined}
              >
                {crumb.label}
              </span>
            )}
            {!isLast ? <span className="breadcrumbs__separator">/</span> : null}
          </span>
        )
      })}
    </nav>
  )
}
