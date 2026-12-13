import type { CoordinateKind } from './constants'
import type { CharacterId, PlacementId, PlaceId, RealmId, SceneId } from './ids'

/**
 * 角色在某一宇宙层、某一地点的出现记录。
 * 同一角色最多只有一条 endedAt === null 的活动记录（数据库部分唯一索引保障）。
 * 坐标一律为地点/场景相对坐标，绝不保存屏幕像素。
 */
export interface CharacterPlacement {
  id: PlacementId
  characterId: CharacterId
  realmId: RealmId
  placeId: PlaceId
  coordinateKind: CoordinateKind
  latitude: number | null
  longitude: number | null
  altitudeKm: number | null
  sceneId: SceneId | null
  /** 归一化场景坐标，范围 [-1, 1] */
  positionX: number | null
  positionY: number | null
  positionZ: number | null
  createdAt: string
  endedAt: string | null
}

export type PlacementCoordinate =
  | {
      kind: 'surface_latlon'
      latitude: number
      longitude: number
      altitudeKm?: number | null
    }
  | {
      kind: 'space_xyz'
      sceneId: SceneId
      x: number
      y: number
      z: number
    }
  | {
      kind: 'anchor'
      sceneId?: SceneId | null
    }

export interface PlacementRequest {
  characterId: CharacterId
  realmId: RealmId
  placeId: PlaceId
  coordinate: PlacementCoordinate
}
