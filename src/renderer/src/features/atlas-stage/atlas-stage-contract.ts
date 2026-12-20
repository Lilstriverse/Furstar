import type {
  CharacterId,
  PlaceId,
  PlacementCoordinateInput,
  RealmCode,
  SceneCode,
  SceneMarker
} from '@shared/contracts'

/**
 * 星图挂载点事件接口（A2 定义，A3 实现真实星图时使用）。
 *
 * A3 接管方式：
 * 1. 在 `src/renderer/src/features/atlas/**` 中实现真实星图组件；
 * 2. 保持 `AtlasStageProps` 的入参与事件语义；
 * 3. 把 `AtlasStagePlaceholder` 换成真实组件即可，App Shell 不需要改动。
 */
export interface PlacementPick {
  placeCode: string
  coordinate: PlacementCoordinateInput
}

export interface AtlasStageEvents {
  onSelectCharacter: (characterId: CharacterId) => void
  onSelectPlace: (placeId: PlaceId) => void
  onViewModeChange: (mode: '3d' | '2d') => void
  onBackToOverview: () => void
  onSceneChange?: (sceneCode: SceneCode) => void
  onPlacementPick?: (pick: PlacementPick) => void
}

/**
 * 渲染层标记：共享 `SceneMarker` 的定位数据 + 地点代码。
 * `placeCode` 只用于渲染层定位，不保存屏幕像素。
 */
export interface AtlasMarker extends SceneMarker {
  placeCode: string
}

export interface AtlasStageProps {
  sceneCode: SceneCode
  realmId: string
  realmMode: RealmCode
  viewMode: '3d' | '2d'
  selectedCharacterId: string | null
  markers: AtlasMarker[]
  events: AtlasStageEvents
  placementMode?: boolean
}

/** 星图挂载点的稳定 DOM id，供 A3 或调试工具定位。 */
export const ATLAS_STAGE_MOUNT_ID = 'furstar-atlas-stage'
