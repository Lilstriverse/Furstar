import { PLACE_CODES } from '@shared/contracts'

/**
 * 太阳系表现配置。
 *
 * 这里只保存“怎么画”（轨道半径、颜色、角度），不保存角色或地点的真实数据。
 * 真实地点 ID 永远来自 markers / 地点查询，不由本文件生成。
 */
export interface SolarBodyLayout {
  placeCode: string
  name: string
  /** 艺术压缩后的轨道半径，不追求天文比例 */
  orbitRadius: number
  planetRadius: number
  color: string
  /** 自转速度（弧度/秒），仅视觉 */
  spinSpeed: number
  /** 公转周期（秒），仅视觉 */
  orbitSeconds: number
  orbitPhase: number
  /** 2D 俯视图上的固定角度（度） */
  angleDeg: number
  entersEarth: boolean
  /** 材质粗糙度与金属度（视觉参数） */
  roughness?: number
  metalness?: number
  /** 大气边缘光配置 */
  atmosphere?: {
    color: string
    opacity?: number
    power?: number
  }
  /** 行星环配置（相对行星半径的倍数） */
  ring?: {
    innerScale: number
    outerScale: number
    tilt: number
  }
}

export const SOLAR_SYSTEM_ART = {
  sunRadius: 1.1,
  sunColor: '#ffd9a0',
  sunGlowColor: '#f0b86e',
  maxOrbitRadius: 9.8,
  /** 太阳系空间归一化坐标 [x,y,z] 的放大系数 */
  spaceScale: 9,
  starCount: 14000,
  earthStarCount: 10000,
  orbitRingOpacity: 0.16,
  /** 火星—木星之间的小行星带视觉粒子预算 */
  asteroidBelt: {
    innerRadius: 5.12,
    outerRadius: 5.78,
    count: 1200,
    thickness: 0.16,
    size: 0.042
  },
  /** 海王星外侧的柯伊伯星尘 */
  kuiperDust: {
    innerRadius: 10.4,
    outerRadius: 12.2,
    count: 540,
    thickness: 0.5,
    size: 0.034
  }
} as const

export const SOLAR_SYSTEM_CAMERA = {
  position: [0, 12.5, 18.5] as [number, number, number],
  fov: 44,
  minDistance: 10,
  maxDistance: 34,
  minPolarAngle: 0.35,
  maxPolarAngle: 1.24,
  minAzimuthAngle: -Math.PI / 3,
  maxAzimuthAngle: Math.PI / 3
} as const

export const EARTH_CAMERA = {
  position: [0, 0, 3.4] as [number, number, number],
  fov: 40,
  minDistance: 2.5,
  maxDistance: 4.4
} as const

export const EARTH_GLOBE_RADIUS = 1

export const SOLAR_BODIES: readonly SolarBodyLayout[] = [
  {
    placeCode: PLACE_CODES.mercury,
    name: '水星',
    orbitRadius: 2.2,
    planetRadius: 0.17,
    color: '#a9a39a',
    spinSpeed: 0.12,
    orbitSeconds: 42,
    orbitPhase: 0.4,
    angleDeg: 198,
    entersEarth: false,
    roughness: 0.92,
    metalness: 0.02
  },
  {
    placeCode: PLACE_CODES.venus,
    name: '金星',
    orbitRadius: 3,
    planetRadius: 0.26,
    color: '#d9b48a',
    spinSpeed: 0.08,
    orbitSeconds: 62,
    orbitPhase: 2.1,
    angleDeg: 232,
    entersEarth: false,
    roughness: 0.86,
    metalness: 0.04,
    atmosphere: { color: '#f2d39a', opacity: 0.26, power: 2.8 }
  },
  {
    placeCode: PLACE_CODES.earth,
    name: '地球',
    orbitRadius: 3.9,
    planetRadius: 0.3,
    color: '#6fa8dc',
    spinSpeed: 0.35,
    orbitSeconds: 88,
    orbitPhase: 3.6,
    angleDeg: 272,
    entersEarth: true,
    roughness: 0.72,
    metalness: 0.08,
    atmosphere: { color: '#7fc4ff', opacity: 0.55, power: 2.4 }
  },
  {
    placeCode: PLACE_CODES.mars,
    name: '火星',
    orbitRadius: 4.8,
    planetRadius: 0.22,
    color: '#c1684a',
    spinSpeed: 0.3,
    orbitSeconds: 116,
    orbitPhase: 5.2,
    angleDeg: 312,
    entersEarth: false,
    roughness: 0.88,
    metalness: 0.03
  },
  {
    placeCode: PLACE_CODES.jupiter,
    name: '木星',
    orbitRadius: 6.2,
    planetRadius: 0.66,
    color: '#d4b18a',
    spinSpeed: 0.5,
    orbitSeconds: 176,
    orbitPhase: 1.2,
    angleDeg: 348,
    entersEarth: false,
    roughness: 0.82,
    metalness: 0.02,
    atmosphere: { color: '#e7c79d', opacity: 0.18, power: 3.0 }
  },
  {
    placeCode: PLACE_CODES.saturn,
    name: '土星',
    orbitRadius: 7.5,
    planetRadius: 0.56,
    color: '#e0c58f',
    spinSpeed: 0.45,
    orbitSeconds: 228,
    orbitPhase: 2.9,
    angleDeg: 24,
    entersEarth: false,
    roughness: 0.86,
    metalness: 0.02,
    ring: { innerScale: 1.34, outerScale: 2.12, tilt: 0.32 }
  },
  {
    placeCode: PLACE_CODES.uranus,
    name: '天王星',
    orbitRadius: 8.7,
    planetRadius: 0.38,
    color: '#9ad3d8',
    spinSpeed: 0.35,
    orbitSeconds: 292,
    orbitPhase: 4.4,
    angleDeg: 66,
    entersEarth: false,
    roughness: 0.78,
    metalness: 0.03,
    atmosphere: { color: '#b8e6e9', opacity: 0.22, power: 3.0 }
  },
  {
    placeCode: PLACE_CODES.neptune,
    name: '海王星',
    orbitRadius: 9.8,
    planetRadius: 0.36,
    color: '#6d8fd6',
    spinSpeed: 0.36,
    orbitSeconds: 352,
    orbitPhase: 5.9,
    angleDeg: 108,
    entersEarth: false,
    roughness: 0.78,
    metalness: 0.04,
    atmosphere: { color: '#8fb2f0', opacity: 0.22, power: 3.0 }
  }
]

/** 2D 俯视图的可用半径（相对地图一半宽度的百分比）。 */
export const SOLAR_MAP_RADIUS_PERCENT = 44
