import {
  FOUR_D_PLACEHOLDER_PLANETS,
  PLACE_CODES,
  REALM_CODES,
  SCENE_CODES,
  type Place,
  type Scene,
  type SceneCode
} from '@shared/contracts'
import { getPlaceDisplayName } from '@renderer/data/archive-view'
import type { ArchiveSnapshot } from '@renderer/data/archive-types'
import type { AtlasMarker } from '../../atlas-stage/atlas-stage-contract'
import { FOUR_D_ART, TOTAL_UNIVERSE_ART, TOTAL_UNIVERSE_SLOTS } from '../config/universe-layout'

export function filterMarkersForRealm(
  markers: readonly AtlasMarker[],
  realmId: string
): AtlasMarker[] {
  if (!realmId) return []
  return markers.filter((marker) => marker.realmId === realmId)
}

export function groupMarkersByPlace(markers: readonly AtlasMarker[]): Map<string, AtlasMarker[]> {
  const groups = new Map<string, AtlasMarker[]>()
  for (const marker of markers) {
    const key = marker.placeId || marker.placeCode
    const list = groups.get(key)
    if (list) list.push(marker)
    else groups.set(key, [marker])
  }
  return groups
}

/** 同一地点的标记按 placeId 聚合；placeId 缺失时退回 placeCode。 */
export function markersForPlace(
  markers: readonly AtlasMarker[],
  placeId: string | null,
  placeCode: string | null
): AtlasMarker[] {
  return markers.filter((marker) => {
    if (placeId && marker.placeId === placeId) return true
    if (placeCode && marker.placeCode === placeCode) return true
    return false
  })
}

export function findPlaceByCode(
  snapshot: ArchiveSnapshot | null,
  code: string,
  realmId?: string | null
): Place | null {
  if (!snapshot) return null
  const candidates = snapshot.places.filter(
    (place) => !place.deletedAt && place.code === code && (!realmId || place.realmId === realmId)
  )
  if (candidates.length === 0) return null
  return [...candidates].sort((left, right) => left.sortOrder - right.sortOrder)[0] ?? null
}

export function findSceneByCode(snapshot: ArchiveSnapshot | null, code: SceneCode): Scene | null {
  return snapshot?.scenes.find((scene) => scene.code === code) ?? null
}

export function placeDisplayName(place: Place | null, fallback: string): string {
  if (!place) return fallback
  return getPlaceDisplayName(place) || fallback
}

export interface TotalUniverseNodeBase {
  placeCode: string
  placeId: string | null
  name: string
  color: string
  position: [number, number, number]
  radius: number
  /** 可进入场景；容器型星座节点为 null */
  targetScene: SceneCode | null
  markerCount: number
}

export interface TotalUniverseChildModel extends TotalUniverseNodeBase {}

export interface TotalUniversePlaceModel extends TotalUniverseNodeBase {
  /** 嵌套在节点内部的次级天体；只有带 targetScene 的子项可点击导航 */
  children: TotalUniverseChildModel[]
}

export interface ConstellationHighlightModel {
  code: string
  name: string
  color: string
  /** 来自 scene.visualConfig.highlightCodes 的显式高亮 */
  highlighted: boolean
}

export interface TotalUniverseModel {
  places: TotalUniversePlaceModel[]
  constellations: ConstellationHighlightModel[]
}

const CONSTELLATION_TYPES = new Set(['constellation'])

const FOUR_D_ART_PLANET_COLORS = [
  '#E9D9B8',
  '#A9C6E8',
  '#D8B4D8',
  '#9FD7D2',
  '#E7C88B',
  '#C7B7E6',
  '#E8B8A6',
  '#B8D4C4',
  '#F0D4A8',
  '#C2C8F0',
  '#D9C2B8',
  '#A8D0E0'
] as const

function resolveNodeScene(
  snapshot: ArchiveSnapshot | null,
  place: Place | null,
  explicit: SceneCode | null | undefined
): SceneCode | null {
  if (explicit !== undefined) return explicit
  if (!snapshot || !place) return null
  const matching = snapshot.scenes.find(
    (scene) => scene.rootPlaceId === place.id && scene.viewKind === '3d_immersive'
  )
  return (
    matching?.code ?? snapshot.scenes.find((scene) => scene.rootPlaceId === place.id)?.code ?? null
  )
}

export function resolveTotalUniverseModel(
  snapshot: ArchiveSnapshot | null,
  markers: readonly AtlasMarker[]
): TotalUniverseModel {
  const places: TotalUniversePlaceModel[] = TOTAL_UNIVERSE_SLOTS.map((slot) => {
    const place = findPlaceByCode(snapshot, slot.placeCode)
    const aggregateCodes = new Set(slot.aggregateCodes)
    const fallbackMarker = markers.find((marker) => aggregateCodes.has(marker.placeCode))
    const children: TotalUniverseChildModel[] = (slot.children ?? [])
      .filter((childSlot) => {
        if (!snapshot || !place) return true
        const childPlace = findPlaceByCode(snapshot, childSlot.placeCode)
        // 优先遵循地点数据中的父子关系（麒麟座 → 玫瑰星云）；无 parentId 时保留布局兜底。
        if (!childPlace || !childPlace.parentId) return true
        return childPlace.parentId === place.id
      })
      .map((childSlot) => {
        const childPlace = findPlaceByCode(snapshot, childSlot.placeCode)
        const childAggregateCodes = new Set(childSlot.aggregateCodes)
        const childFallbackMarker = markers.find((marker) =>
          childAggregateCodes.has(marker.placeCode)
        )
        return {
          placeCode: childSlot.placeCode,
          placeId: childPlace?.id ?? childFallbackMarker?.placeId ?? null,
          name: placeDisplayName(childPlace, childSlot.fallbackLabel),
          color: childPlace?.displayColor ?? childSlot.fallbackColor,
          position: [
            slot.position[0] + childSlot.offset[0] * slot.radius,
            slot.position[1] + childSlot.offset[1] * slot.radius,
            slot.position[2] + childSlot.offset[2] * slot.radius
          ],
          radius: slot.radius * childSlot.radiusScale,
          targetScene: resolveNodeScene(snapshot, childPlace, childSlot.targetScene),
          markerCount: markers.filter((marker) => childAggregateCodes.has(marker.placeCode)).length
        }
      })
    return {
      placeCode: slot.placeCode,
      placeId: place?.id ?? fallbackMarker?.placeId ?? null,
      name: placeDisplayName(place, slot.fallbackLabel),
      color: place?.displayColor ?? slot.fallbackColor,
      position: slot.position,
      radius: slot.radius,
      targetScene: resolveNodeScene(snapshot, place, slot.targetScene),
      markerCount: markers.filter((marker) => aggregateCodes.has(marker.placeCode)).length,
      children
    }
  })

  const scene = findSceneByCode(snapshot, SCENE_CODES.realTotalUniverse3D)
  const highlightCodes = scene?.visualConfig.highlightCodes ?? []
  const constellationMap = new Map<string, ConstellationHighlightModel>()

  highlightCodes.forEach((code, index) => {
    if (!code || constellationMap.has(code)) return
    const place =
      findPlaceByCode(snapshot, code) ??
      snapshot?.places.find((item) => !item.deletedAt && item.id === code) ??
      null
    const key = place?.code ?? code
    if (constellationMap.has(key)) return
    const color =
      place?.displayColor ??
      TOTAL_UNIVERSE_ART.constellationColors[
        index % TOTAL_UNIVERSE_ART.constellationColors.length
      ] ??
      '#80BFEF'
    constellationMap.set(key, {
      code: key,
      name: placeDisplayName(place, key),
      color,
      highlighted: true
    })
  })

  // 地点数据中的星座/星云也可以作为高亮目标，避免只依赖场景配置。
  const realRealmId = snapshot?.realms.find((realm) => realm.code === REALM_CODES.real)?.id ?? null
  const dataConstellations = (snapshot?.places ?? [])
    .filter(
      (place) =>
        !place.deletedAt &&
        (!realRealmId || place.realmId === realRealmId) &&
        CONSTELLATION_TYPES.has(place.placeType)
    )
    .sort((left, right) => left.sortOrder - right.sortOrder)

  dataConstellations.forEach((place, index) => {
    if (constellationMap.has(place.code)) return
    constellationMap.set(place.code, {
      code: place.code,
      name: placeDisplayName(place, place.code),
      color:
        place.displayColor ??
        TOTAL_UNIVERSE_ART.constellationColors[
          index % TOTAL_UNIVERSE_ART.constellationColors.length
        ] ??
        '#80BFEF',
      highlighted: false
    })
  })

  return {
    places,
    // 麒麟座已作为总宇宙顶级容器地点呈现（含玫瑰星云子项），不再重复叠加通用星座模板。
    constellations: [...constellationMap.values()].filter(
      (highlight) => highlight.code !== PLACE_CODES.monoceros
    )
  }
}

export interface FourDPlanetModel {
  placeId: string
  placeCode: string
  name: string
  color: string
  description: string
  allowCharacterCreation: boolean
  markers: AtlasMarker[]
  position: [number, number, number]
  position2d: { x: number; y: number }
}

function asFiniteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function readVec3FromMapConfig(
  mapConfig: Record<string, unknown>
): [number, number, number] | null {
  const position = mapConfig.position
  if (Array.isArray(position) && position.length >= 3) {
    const x = asFiniteNumber(position[0])
    const y = asFiniteNumber(position[1])
    const z = asFiniteNumber(position[2])
    if (x !== null && y !== null && z !== null) return [x, y, z]
  }
  const x = asFiniteNumber(mapConfig.x ?? mapConfig.positionX ?? mapConfig.anchorX)
  const y = asFiniteNumber(mapConfig.y ?? mapConfig.positionY ?? mapConfig.anchorY)
  const z = asFiniteNumber(mapConfig.z ?? mapConfig.positionZ ?? mapConfig.anchorZ)
  if (x !== null && y !== null && z !== null) return [x, y, z]
  return null
}

function readPercent2dFromMapConfig(
  mapConfig: Record<string, unknown>
): { x: number; y: number } | null {
  const x = asFiniteNumber(mapConfig.x2d ?? mapConfig.percentX ?? mapConfig.screenX)
  const y = asFiniteNumber(mapConfig.y2d ?? mapConfig.percentY ?? mapConfig.screenY)
  if (x !== null && y !== null) return { x, y }

  const xRaw = asFiniteNumber(mapConfig.x)
  const yRaw = asFiniteNumber(mapConfig.y)
  const zRaw = asFiniteNumber(mapConfig.z)
  if (
    xRaw !== null &&
    yRaw !== null &&
    zRaw === null &&
    xRaw >= 0 &&
    xRaw <= 100 &&
    yRaw >= 0 &&
    yRaw <= 100
  ) {
    return { x: xRaw, y: yRaw }
  }
  return null
}

function clampPercent(value: number): number {
  return Math.min(88, Math.max(12, value))
}

const FOUR_D_GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5))

/**
 * 四维星球 3D 全屏非共面布局：
 * 三层半径（内/中/外）+ 交错的 Y 高度 + 不同深度 Z，按黄金角确定性展开；
 * 不依赖随机数，9 颗星球可覆盖画面上下左右且避免共面拥挤。
 */
function deterministicPosition(index: number, total: number): [number, number, number] {
  const safeTotal = Math.max(total, 1)
  const shell = index % 3
  const ring = Math.floor(index / 3)
  const shellRadii = [3.0, 3.6, 4.2]
  const shellJitter = [0.3, 0.35, 0.4]
  const shellHeights = [0.6, 1.2, 1.7]
  const shellCount = Math.max(1, Math.ceil(safeTotal / 3))
  const extraRing = ring >= shellCount ? (ring - shellCount + 1) * 0.22 : 0
  const radius = (shellRadii[shell] ?? 3.6) + (ring % 2) * (shellJitter[shell] ?? 0.35) + extraRing
  // 相位经过初始相机校准：9 颗星球覆盖全屏、避开中央核心与左上角列表，并保持三层非共面。
  const angle = index * FOUR_D_GOLDEN_ANGLE * 3 + 1.25 + shell * 3.5
  const height = ((ring + shell) % 2 === 0 ? -1 : 1) * (shellHeights[shell] ?? 1.2)
  return [Math.cos(angle) * radius, height, Math.sin(angle) * radius * 0.95]
}

function deterministicPercent2d(index: number, total: number): { x: number; y: number } {
  const safeTotal = Math.max(total, 1)
  const shell = index % 3
  const ring = Math.floor(index / 3)
  const shellRadii = [22, 33, 42]
  const shellCount = Math.max(1, Math.ceil(safeTotal / 3))
  const extraRing = ring >= shellCount ? (ring - shellCount + 1) * 1.2 : 0
  const radius = Math.min(45, (shellRadii[shell] ?? 33) + (ring % 2) * 2.2 + extraRing)
  const angle = index * FOUR_D_GOLDEN_ANGLE + 0.55 + shell * 0.75
  return {
    x: clampPercent(50 + Math.cos(angle) * radius),
    y: clampPercent(50 + Math.sin(angle) * radius * 0.92)
  }
}

interface FourDPlanetDraft {
  placeId: string
  placeCode: string
  name: string
  color: string | null
  description: string
  allowCharacterCreation: boolean
  mapConfig: Record<string, unknown>
  markers: AtlasMarker[]
}

/**
 * 四维星球名称、颜色、位置全部来自地点数据与 markers；
 * 仅在没有任何地点数据时使用契约里的占位星球种子兜底。
 */
export function resolveFourDPlanets(
  snapshot: ArchiveSnapshot | null,
  markers: readonly AtlasMarker[],
  realmId?: string | null
): FourDPlanetModel[] {
  const fourDRealm = snapshot?.realms.find((realm) => realm.code === REALM_CODES.fourD)
  const targetRealmId = realmId || fourDRealm?.id || markers[0]?.realmId || ''

  const placeRecords = (snapshot?.places ?? [])
    .filter(
      (place) =>
        !place.deletedAt &&
        place.realmId === targetRealmId &&
        place.code !== PLACE_CODES.fourDUniverse &&
        place.placeType !== 'universe'
    )
    .sort((left, right) => left.sortOrder - right.sortOrder)

  const drafts: FourDPlanetDraft[] = []
  const matchedMarkerIds = new Set<string>()

  for (const place of placeRecords) {
    const placeMarkers = markersForPlace(markers, place.id, place.code)
    placeMarkers.forEach((marker) => matchedMarkerIds.add(marker.characterId))
    drafts.push({
      placeId: place.id,
      placeCode: place.code,
      name: placeDisplayName(place, place.code),
      color: place.displayColor,
      description: place.description,
      allowCharacterCreation: place.allowCharacterCreation,
      mapConfig: place.mapConfig,
      markers: placeMarkers
    })
  }

  const unmatchedGroups = new Map<string, AtlasMarker[]>()
  for (const marker of markers) {
    if (matchedMarkerIds.has(marker.characterId)) continue
    const key = marker.placeId || marker.placeCode || marker.characterId
    const list = unmatchedGroups.get(key)
    if (list) list.push(marker)
    else unmatchedGroups.set(key, [marker])
  }

  for (const group of unmatchedGroups.values()) {
    const first = group[0]
    if (!first) continue
    drafts.push({
      placeId: first.placeId,
      placeCode: first.placeCode,
      name: first.placeName || first.placeCode,
      color: null,
      description: '',
      allowCharacterCreation: true,
      mapConfig: {},
      markers: group
    })
  }

  if (drafts.length === 0) {
    // 契约种子仅作为“数据缺失”兜底，正常路径始终读取 places/markers。
    FOUR_D_PLACEHOLDER_PLANETS.forEach((planet) => {
      drafts.push({
        placeId: `four_d_${planet.code}`,
        placeCode: planet.code,
        name: planet.name,
        color: null,
        description: '',
        allowCharacterCreation: true,
        mapConfig: {},
        markers: []
      })
    })
  }

  const total = drafts.length
  return drafts.map((draft, index) => {
    const mapPosition = readVec3FromMapConfig(draft.mapConfig)
    const position = mapPosition ?? deterministicPosition(index, total)
    const explicit2d = readPercent2dFromMapConfig(draft.mapConfig)
    const derived2d = deterministicPercent2d(index, total)
    const positionFrom3d2d = mapPosition
      ? {
          x: 50 + (mapPosition[0] / FOUR_D_ART.worldRadius) * FOUR_D_ART.mapRadiusPercent,
          y: 50 + (mapPosition[2] / FOUR_D_ART.worldRadius) * FOUR_D_ART.mapRadiusPercent
        }
      : null
    const position2d = explicit2d ?? positionFrom3d2d ?? derived2d
    const fallbackColor =
      FOUR_D_ART_PLANET_COLORS[index % FOUR_D_ART_PLANET_COLORS.length] ?? '#C7B2FF'
    return {
      placeId: draft.placeId,
      placeCode: draft.placeCode,
      name: draft.name,
      color: draft.color ?? fallbackColor,
      description: draft.description,
      allowCharacterCreation: draft.allowCharacterCreation,
      markers: draft.markers,
      position,
      position2d: { x: clampPercent(position2d.x), y: clampPercent(position2d.y) }
    }
  })
}
