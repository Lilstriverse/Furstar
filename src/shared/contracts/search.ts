import type { CanonState } from './constants'
import type { CharacterId, PlaceId, RealmId, StatusId } from './ids'

export type SearchEntityKind = 'character' | 'place' | 'story' | 'event' | 'artwork' | 'quote'

export interface SearchFilters {
  realmId?: RealmId
  placeId?: PlaceId
  species?: string
  statusId?: StatusId
  canonState?: CanonState
  tagIds?: string[]
  hasArtwork?: boolean
  hasTimelineMedia?: boolean
  kinds?: SearchEntityKind[]
}

export interface SearchQuery {
  text: string
  filters?: SearchFilters
}

export interface SearchResultItem {
  kind: SearchEntityKind
  id: string
  characterId: CharacterId | null
  title: string
  subtitle: string | null
  realmId: RealmId | null
  placeId: PlaceId | null
  thumbnailMediaId: string | null
}

export interface SearchResponse {
  query: string
  items: SearchResultItem[]
  /** 结果按实体类型分组，便于覆盖层显示 */
  total: number
}
