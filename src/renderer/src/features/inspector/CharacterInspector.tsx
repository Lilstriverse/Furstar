import { Link } from 'react-router-dom'
import { CANON_STATE_LABELS_ZH } from '@shared/contracts'
import { useCharacterRow } from '@renderer/data/use-archive-data'
import { useAppUiStore } from '@renderer/ui/app-ui-store'
import { Avatar } from '@renderer/components/Avatar'
import { StatusPill } from '@renderer/components/StatusPill'
import { CloseIcon } from '@renderer/components/icons'

export function CharacterInspector(): React.JSX.Element | null {
  const characterId = useAppUiStore((state) => state.inspectorCharacterId)
  const closeInspector = useAppUiStore((state) => state.closeInspector)
  const row = useCharacterRow(characterId ?? undefined)

  if (!characterId || !row) return null

  return (
    <aside className="inspector" aria-label="角色摘要">
      <header className="inspector__header">
        <span className="inspector__eyebrow">角色摘要</span>
        <button
          type="button"
          className="icon-button"
          onClick={closeInspector}
          aria-label="关闭角色摘要"
          title="关闭"
        >
          <CloseIcon size={16} />
        </button>
      </header>

      <div className="inspector__body scroll-area">
        <div className="inspector__identity">
          <Avatar name={row.character.name} size={72} mediaId={row.character.avatarMediaId} />
          <div>
            <h2 className="inspector__name">{row.character.name}</h2>
            <p className="inspector__species">{row.character.species || '物种未设定'}</p>
            <StatusPill label={row.summary.statusLabel} color={row.summary.statusColor} />
          </div>
        </div>

        <dl className="inspector__meta">
          <div>
            <dt>当前位置</dt>
            <dd>{row.placeLabel}</dd>
          </div>
          <div>
            <dt>宇宙层</dt>
            <dd>{row.realm?.name ?? '未定位'}</dd>
          </div>
          <div>
            <dt>创作状态</dt>
            <dd>{CANON_STATE_LABELS_ZH[row.character.canonState]}</dd>
          </div>
          <div>
            <dt>跨宇宙</dt>
            <dd>{row.character.movementScope === 'cross_realm' ? '探索者' : '固定位置'}</dd>
          </div>
        </dl>

        <figure className="inspector__message">
          <blockquote>{row.character.message ?? '还没有留下留言。'}</blockquote>
        </figure>
      </div>

      <footer className="inspector__footer">
        <Link
          className="btn btn--primary"
          to={`/characters/${row.character.id}`}
          state={{ from: 'atlas' }}
        >
          打开完整资料
        </Link>
      </footer>
    </aside>
  )
}
