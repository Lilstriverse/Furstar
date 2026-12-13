import type { SoftDeletable, Timestamped } from './common'
import type { TimelineTimeKind } from './constants'
import type { CharacterId, MediaAssetId, PlaceId, StoryDocumentId, TimelineEventId } from './ids'

export interface TimelineEvent extends Timestamped, SoftDeletable {
  id: TimelineEventId
  characterId: CharacterId
  title: string
  description: string
  /** 显示时间，可自由书写，不强转公历 */
  timeDisplay: string
  timeKind: TimelineTimeKind
  sortIndex: number
  placeId: PlaceId | null
  storyDocumentId: StoryDocumentId | null
}

export interface TimelineEventMedia {
  eventId: TimelineEventId
  mediaId: MediaAssetId
  caption: string | null
  sortOrder: number
}
