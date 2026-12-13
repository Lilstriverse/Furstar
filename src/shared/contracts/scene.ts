import type { SceneCode, SceneViewKind } from './constants'
import type { CharacterId, MediaAssetId, PlaceId, SceneId, StatusId } from './ids'

export interface SceneCameraConfig {
  initialPosition: [number, number, number]
  target: [number, number, number]
  minDistance: number
  maxDistance: number
  allowUserRotate: boolean
  /** 固定为 false：v1 不提供自由飞行 */
  allowFreeFlight: false
}

export interface SceneVisualConfig {
  backgroundColor: string
  supportsDarkTheme: boolean
  highlightCodes: string[]
  notes?: string
}

export interface Scene {
  id: SceneId
  code: SceneCode
  name: string
  viewKind: SceneViewKind
  rootPlaceId: PlaceId | null
  isInitial: boolean
  supportsDarkTheme: boolean
  cameraConfig: SceneCameraConfig
  visualConfig: SceneVisualConfig
  sortOrder: number
  enabled: boolean
}

/** 场景注册表条目：数据驱动，页面不得用 if (scene === ...) 写死地点。 */
export interface SceneDefinition {
  code: SceneCode
  name: string
  viewKind: SceneViewKind
  realmCode: 'real' | 'dark' | 'four_d'
  rootPlaceCode: string | null
  isInitial: boolean
  supportsDarkTheme: boolean
  allowsCharacterCreation: boolean
}

/** 3D/2D 星图上的角色标记；坐标来自出现记录，不保存屏幕像素。 */
export interface SceneMarker {
  characterId: CharacterId
  name: string
  avatarMediaId: MediaAssetId | null
  statusId: StatusId
  statusLabel: string
  statusColor: string
  realmId: string
  placeId: PlaceId
  placeName: string
  latitude: number | null
  longitude: number | null
  positionX: number | null
  positionY: number | null
  positionZ: number | null
}
