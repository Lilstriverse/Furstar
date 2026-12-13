import type { Timestamped } from './common'
import type { CharacterId, TagId } from './ids'

export interface Tag extends Timestamped {
  id: TagId
  name: string
  color: string | null
}

export interface CharacterTag {
  characterId: CharacterId
  tagId: TagId
}
