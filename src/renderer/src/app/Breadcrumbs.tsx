import { Link, useLocation } from 'react-router-dom'
import { findCharacterRow } from '@renderer/data/archive-view'
import { useArchiveSnapshot, useCharacterRows } from '@renderer/data/use-archive-data'
import { useAppUiStore } from '@renderer/ui/app-ui-store'
import {
  resolveRealmDisplayName,
  resolveSceneDisplayName,
  resolveSceneRealmCode
} from '@renderer/ui/scene-display'

interface Crumb {
  label: string
  to?: string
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

interface BreadcrumbsProps {
  hidden?: boolean
}

export function Breadcrumbs({ hidden = false }: BreadcrumbsProps): React.JSX.Element {
  const pathname = useLocation().pathname
  const realmMode = useAppUiStore((state) => state.realmMode)
  const atlasSceneCode = useAppUiStore((state) => state.atlasSceneCode)
  const viewMode = useAppUiStore((state) => state.viewMode)
  const rows = useCharacterRows()
  const snapshot = useArchiveSnapshot()

  const characterId = pathname.startsWith('/characters/')
    ? decodeURIComponent(pathname.slice('/characters/'.length))
    : null
  const characterName = characterId
    ? (findCharacterRow(rows, characterId)?.character.name ?? null)
    : null
  const activeRealmCode = resolveSceneRealmCode(atlasSceneCode, realmMode)
  const sceneLabel = resolveSceneDisplayName(
    atlasSceneCode,
    viewMode,
    snapshot?.scenes.find((scene) => scene.code === atlasSceneCode)?.name
  )
  const realmLabel = resolveRealmDisplayName(
    activeRealmCode,
    snapshot?.realms.find((realm) => realm.code === activeRealmCode)?.name
  )

  const crumbs = resolveCrumbs(pathname, realmLabel, sceneLabel, characterName)

  return (
    <nav className="breadcrumbs" aria-label="面包屑" hidden={hidden}>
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
