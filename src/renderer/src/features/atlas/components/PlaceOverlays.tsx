import type { AtlasMarker } from '../../atlas-stage/atlas-stage-contract'

interface PlaceMarkerListProps {
  markers: readonly AtlasMarker[]
  selectedCharacterId: string | null
  onSelectCharacter: (characterId: AtlasMarker['characterId']) => void
  emptyText?: string
  label?: string
}

export function PlaceMarkerList({
  markers,
  selectedCharacterId,
  onSelectCharacter,
  emptyText = '这个地点暂无角色。',
  label = '角色标记'
}: PlaceMarkerListProps): React.JSX.Element {
  if (markers.length === 0) {
    return <p className="fa-panel__empty">{emptyText}</p>
  }

  return (
    <ul className="fa-marker-list" aria-label={label}>
      {markers.map((marker) => (
        <li key={marker.characterId}>
          <button
            type="button"
            className={
              marker.characterId === selectedCharacterId
                ? 'fa-marker-item fa-marker-item--selected'
                : 'fa-marker-item'
            }
            aria-label={marker.name}
            aria-pressed={marker.characterId === selectedCharacterId}
            data-character-id={marker.characterId}
            data-place-code={marker.placeCode}
            onClick={() => onSelectCharacter(marker.characterId)}
          >
            <span className="fa-marker-item__name">{marker.name}</span>
            <span className="fa-marker-item__status" style={{ color: marker.statusColor }}>
              {marker.statusLabel}
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}

interface PlaceCapacityProps {
  activeCount: number
  capacity: number | null
}

export function PlaceCapacity({ activeCount, capacity }: PlaceCapacityProps): React.JSX.Element {
  const full = capacity !== null && activeCount >= capacity
  return (
    <div className="fa-capacity" data-full={full ? 'true' : 'false'}>
      <span className="fa-capacity__value">
        角色容量 {activeCount} / {capacity ?? '不限'}
      </span>
      {full && <span className="fa-capacity__full">已满</span>}
    </div>
  )
}
