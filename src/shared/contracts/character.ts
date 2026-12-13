import type { SoftDeletable, Timestamped } from './common'
import type { CanonState, MovementScope } from './constants'
import type { CharacterId, MediaAssetId, RealmId, StatusId } from './ids'
import type { CharacterPlacement } from './placement'
import type { Quote } from './quote'
import type { Status } from './status'

export interface Character extends Timestamped, SoftDeletable {
  id: CharacterId
  name: string
  species: string
  avatarMediaId: MediaAssetId | null
  ageNumber: number | null
  /** 自由文本，支持虚构历法 */
  birthdayText: string | null
  /** 由用户代角色书写的一条留言（不是关系备注） */
  message: string | null
  currentStatusId: StatusId
  homeRealmId: RealmId
  movementScope: MovementScope
  canonState: CanonState
}

export interface CharacterSummary {
  id: CharacterId
  name: string
  species: string
  avatarMediaId: MediaAssetId | null
  statusId: StatusId
  statusLabel: string
  statusColor: string
  realmId: RealmId
  placeId: string
  placeName: string
  canonState: CanonState
}

export interface CharacterDetail {
  character: Character
  placement: CharacterPlacement | null
  status: Status | null
  quotes: Quote[]
}
