import type { SoftDeletable, Timestamped } from './common'
import type { PlaceType } from './constants'
import type { MediaAssetId, PlaceId, RealmId } from './ids'

export interface Place extends Timestamped, SoftDeletable {
  id: PlaceId
  realmId: RealmId
  parentId: PlaceId | null
  code: string
  name: string
  nameEn: string | null
  placeType: PlaceType
  description: string
  allowCharacterCreation: boolean
  /** null 表示不限制；计数范围是“宇宙层 + 地点”的活动出现记录 */
  maxActiveCharacters: number | null
  displayColor: string | null
  iconMediaId: MediaAssetId | null
  /** 轨道、锚点、显示比例等可视化配置 */
  mapConfig: Record<string, unknown>
  sortOrder: number
}

export interface PlaceNode extends Place {
  children: PlaceNode[]
}
