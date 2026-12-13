import type { CharacterId, QuoteId } from './ids'

export interface Quote {
  id: QuoteId
  characterId: CharacterId
  content: string
  sortOrder: number
}
