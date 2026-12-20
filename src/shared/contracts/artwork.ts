import type { SoftDeletable, Timestamped } from './common'
import type { ArtworkMediaRole } from './constants'
import type { ArtistId, ArtworkId, CharacterId, MediaAssetId } from './ids'

export interface Artist extends Timestamped {
  id: ArtistId
  name: string
  contact: string | null
  notes: string | null
}

export interface Artwork extends Timestamped, SoftDeletable {
  id: ArtworkId
  title: string
  artistId: ArtistId | null
  /** 创作/完成日期，允许文本 */
  dateDisplay: string
  /** 最小货币单位（分），避免浮点误差 */
  priceMinor: number | null
  currencyCode: string | null
  licenseText: string | null
  commissionStatus: string | null
  notes: string | null
}

export type { ArtworkMediaRole }

export interface ArtworkMedia {
  artworkId: ArtworkId
  mediaId: MediaAssetId
  role: ArtworkMediaRole
  sortOrder: number
}

export interface ArtworkCharacter {
  artworkId: ArtworkId
  characterId: CharacterId
}
