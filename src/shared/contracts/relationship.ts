import type { Timestamped } from './common'
import type { CharacterId, RelationshipId } from './ids'

/** 严格有向关系；A → B 与 B → A 是两条不同关系，禁止自指。 */
export interface Relationship extends Timestamped {
  id: RelationshipId
  sourceCharacterId: CharacterId
  targetCharacterId: CharacterId
  label: string
  note: string | null
  sortOrder: number
}
