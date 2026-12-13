import { Link } from 'react-router-dom'
import type { CharacterRow } from '@renderer/data/archive-view'
import { Avatar } from '@renderer/components/Avatar'
import { StatusPill } from '@renderer/components/StatusPill'

interface CharacterCardProps {
  row: CharacterRow
}

export function CharacterCard({ row }: CharacterCardProps): React.JSX.Element {
  return (
    <Link
      className="character-card"
      to={`/characters/${row.character.id}`}
      state={{ from: 'archive' }}
      title={`打开 ${row.character.name} 的完整资料`}
    >
      <Avatar name={row.character.name} size={42} mediaId={row.character.avatarMediaId} />
      <span className="character-card__body">
        <span className="character-card__name-row">
          <span className="character-card__name">{row.character.name}</span>
          <StatusPill label={row.summary.statusLabel} color={row.summary.statusColor} />
        </span>
        <span className="character-card__species">{row.character.species || '物种未设定'}</span>
        <span className="character-card__place">{row.placeLabel}</span>
      </span>
    </Link>
  )
}
