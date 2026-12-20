import {
  ANDROMEDA_BLACK_HOLE_DISPLAY_NAME,
  PLACE_CODES,
  SCENE_CODES,
  type SceneCode
} from '@shared/contracts'

/** 总宇宙中嵌入在父地点内部的天体；只用于层级视觉与统计聚合，不作为顶级地点。 */
export interface TotalUniverseChildSlot {
  placeCode: string
  fallbackLabel: string
  fallbackColor: string
  /** 相对父节点视觉半径的比例 */
  radiusScale: number
  /** 相对父节点的偏移，单位为父节点视觉半径 */
  offset: [number, number, number]
  /** 子项可进入的场景；null 表示仅作层级展示 */
  targetScene?: SceneCode | null
  aggregateCodes: readonly string[]
}

/** 总宇宙视角中关键地点的艺术布局；地点名称与颜色优先读取地点数据。 */
export interface TotalUniverseSlot {
  placeCode: string
  fallbackLabel: string
  fallbackColor: string
  position: [number, number, number]
  radius: number
  targetScene: SceneCode | null
  /** 统计聚合数量时包含哪些地点代码 */
  aggregateCodes: readonly string[]
  /** 嵌套在节点内部的次级天体（如太阳系 → 地球） */
  children?: readonly TotalUniverseChildSlot[]
}

export const TOTAL_UNIVERSE_SLOTS: readonly TotalUniverseSlot[] = [
  {
    placeCode: PLACE_CODES.solarSystem,
    fallbackLabel: '太阳系',
    fallbackColor: '#80BFEF',
    position: [-6.1, -1.3, 1.7],
    radius: 0.42,
    targetScene: SCENE_CODES.realSolarSystem3D,
    aggregateCodes: [
      PLACE_CODES.solarSystem,
      PLACE_CODES.sun,
      PLACE_CODES.mercury,
      PLACE_CODES.venus,
      PLACE_CODES.earth,
      PLACE_CODES.mars,
      PLACE_CODES.jupiter,
      PLACE_CODES.saturn,
      PLACE_CODES.uranus,
      PLACE_CODES.neptune,
      PLACE_CODES.solarSystemSpace
    ],
    children: [
      {
        placeCode: PLACE_CODES.earth,
        fallbackLabel: '地球',
        fallbackColor: '#6FA8DC',
        // 真实宇宙尺度下地球仅为太阳系节点内约 6% 半径的极小蓝白点。
        radiusScale: 0.06,
        offset: [0.78, 0.04, 0.44],
        aggregateCodes: [PLACE_CODES.earth]
      }
    ]
  },
  {
    placeCode: PLACE_CODES.andromedaBlackHole,
    fallbackLabel: ANDROMEDA_BLACK_HOLE_DISPLAY_NAME,
    fallbackColor: '#F0B86E',
    position: [5.3, 1.45, -1.35],
    radius: 0.62,
    targetScene: SCENE_CODES.realAndromedaBlackHole3D,
    aggregateCodes: [PLACE_CODES.andromedaBlackHole]
  },
  {
    placeCode: PLACE_CODES.monoceros,
    fallbackLabel: '麒麟座',
    fallbackColor: '#B8CEF2',
    position: [3.15, -2.2, 4.3],
    radius: 1.55,
    targetScene: null,
    aggregateCodes: [PLACE_CODES.monoceros, PLACE_CODES.rosetteNebula],
    children: [
      {
        placeCode: PLACE_CODES.rosetteNebula,
        fallbackLabel: '玫瑰星云',
        fallbackColor: '#D55C91',
        // 玫瑰星云位于麒麟座星群内部，视觉上明确为麒麟座的一部分。
        radiusScale: 0.4,
        offset: [0.5, 0.37, 0.1],
        targetScene: SCENE_CODES.realRosetteNebula3D,
        aggregateCodes: [PLACE_CODES.rosetteNebula]
      }
    ]
  }
]

export const TOTAL_UNIVERSE_ART = {
  /** 总宇宙中心黑洞 3D ray-march 史瓦西半径（世界单位） */
  blackHoleRadius: 0.42,
  constellationScale: 5.4,
  constellationColors: ['#80BFEF', '#F0B86E', '#D55C91', '#9FE0D2', '#C7B2FF']
} as const

export const TOTAL_UNIVERSE_CAMERA = {
  position: [0, 5.2, 15.2] as [number, number, number],
  fov: 45,
  minDistance: 9,
  maxDistance: 24,
  minPolarAngle: 0.45,
  maxPolarAngle: 1.35,
  minAzimuthAngle: -0.85,
  maxAzimuthAngle: 0.85
} as const

export const ANDROMEDA_ART = {
  coreRadius: 1.15,
  portalHitRadius: 2.35,
  diskRadius: 2.0,
  diskThickness: 0.2,
  markerOrbitRadius: 4.1,
  // 黑洞背景使用高密度 3D 微星点（现实层 18000，暗宇宙按主题 starScale 缩放）
  starCount: 22000,
  markerScale: 1.0,
  /** 3D ray-march 黑洞的史瓦西半径（世界单位）：默认相机距离下匹配电影化构图 */
  blackHoleRadius: 0.34
} as const

export const ANDROMEDA_CAMERA = {
  position: [0, 1.05, 7.75] as [number, number, number],
  fov: 42,
  minDistance: 4.2,
  maxDistance: 11,
  minPolarAngle: 0.35,
  maxPolarAngle: 1.48,
  minAzimuthAngle: -1.1,
  maxAzimuthAngle: 1.1
} as const

export const ROSETTE_ART = {
  seedStarCount: 11000,
  nebulaParticleCount: 1100,
  markerScale: 1.0
} as const

export const ROSETTE_CAMERA = {
  position: [0, 1.8, 7.8] as [number, number, number],
  fov: 42,
  minDistance: 4,
  maxDistance: 12,
  minPolarAngle: 0.3,
  maxPolarAngle: 1.45,
  minAzimuthAngle: -1.15,
  maxAzimuthAngle: 1.15
} as const

export const FOUR_D_ART = {
  worldRadius: 6.2,
  mapRadiusPercent: 38,
  starCount: 4200,
  planetBaseRadius: 0.52,
  markerOrbitRadius: 1.3,
  ribbonCount: 5,
  orbitMaxRadius: 7.1,
  tesseractRadius: 1.58
} as const

export const FOUR_D_CAMERA = {
  position: [0, 4.9, 10.7] as [number, number, number],
  fov: 43,
  minDistance: 5.6,
  maxDistance: 16,
  minPolarAngle: 0.32,
  maxPolarAngle: 1.38,
  minAzimuthAngle: -1.25,
  maxAzimuthAngle: 1.25
} as const
