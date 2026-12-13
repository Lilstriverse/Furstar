import type { SoftDeletable, Timestamped } from './common'
import type { CharacterId, StoryDocumentId } from './ids'

export interface StoryDocument extends Timestamped, SoftDeletable {
  id: StoryDocumentId
  characterId: CharacterId
  title: string
  /** 例如“少年期”“旅居期” */
  stageLabel: string | null
  /** 受限富文本 JSON（段落/标题/列表/引用），禁止原始 HTML/iframe */
  contentJson: string
  sortOrder: number
}
