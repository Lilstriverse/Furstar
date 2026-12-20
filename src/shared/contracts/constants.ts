/** 三个宇宙层的稳定代码（数据库 `realms.code`）。 */
export const REALM_CODE_VALUES = ['real', 'dark', 'four_d'] as const
export type RealmCode = (typeof REALM_CODE_VALUES)[number]

export const REALM_CODES = {
  real: 'real',
  dark: 'dark',
  fourD: 'four_d'
} as const satisfies Record<string, RealmCode>

export const REALM_MODE_VALUES = ['base', 'mirror_overlay', 'independent'] as const
export type RealmMode = (typeof REALM_MODE_VALUES)[number]

export const PLACE_TYPE_VALUES = [
  'universe',
  'galaxy',
  'constellation',
  'nebula',
  'star_system',
  'star',
  'planet',
  'black_hole',
  'space_zone',
  'other'
] as const
export type PlaceType = (typeof PLACE_TYPE_VALUES)[number]

/** 现实地点的稳定代码（数据库 `places.code`）。 */
export const PLACE_CODES = {
  observableUniverse: 'observable_universe',
  milkyWay: 'milky_way',
  solarSystem: 'solar_system',
  sun: 'sun',
  mercury: 'mercury',
  venus: 'venus',
  earth: 'earth',
  mars: 'mars',
  jupiter: 'jupiter',
  saturn: 'saturn',
  uranus: 'uranus',
  neptune: 'neptune',
  solarSystemSpace: 'solar_system_space',
  andromedaGalaxy: 'andromeda_galaxy',
  andromedaBlackHole: 'andromeda_central_black_hole',
  monoceros: 'monoceros',
  rosetteNebula: 'rosette_nebula',
  fourDUniverse: 'four_d_universe'
} as const

export type PlaceCode = (typeof PLACE_CODES)[keyof typeof PLACE_CODES]

/** 界面显示名覆盖：仙女座中心黑洞在 UI 中显示为 J0040+41。 */
export const PLACE_DISPLAY_NAME_OVERRIDES: Readonly<Record<string, string>> = {
  [PLACE_CODES.andromedaBlackHole]: 'J0040+41'
}

export const ANDROMEDA_BLACK_HOLE_DISPLAY_NAME = 'J0040+41'

/**
 * 四维宇宙占位星球默认种子（9 颗）。名称可由用户在四维界面内重命名或增删；
 * 页面必须读取数据/契约，不得在组件里写死这些名称。
 */
export const FOUR_D_PLACEHOLDER_PLANETS = [
  { code: 'four_d_planet_huimeng', name: '洄梦' },
  { code: 'four_d_planet_jingchao', name: '镜潮' },
  { code: 'four_d_planet_xianting', name: '弦庭' },
  { code: 'four_d_planet_wuan', name: '无岸' },
  { code: 'four_d_planet_xingxi', name: '星汐' },
  { code: 'four_d_planet_wuyin', name: '雾垠' },
  { code: 'four_d_planet_lanxi', name: '岚隙' },
  { code: 'four_d_planet_zhuzhou', name: '烛昼' },
  { code: 'four_d_planet_miguang', name: '弥光' }
] as const

export type FourDPlanetSeed = (typeof FOUR_D_PLACEHOLDER_PLANETS)[number]

/** 场景稳定代码（数据库 `scenes.code`）。 */
export const SCENE_CODES = {
  realSolarSystem3D: 'real_solar_system_3d',
  realSolarSystem2D: 'real_solar_system_2d',
  realEarth3D: 'real_earth_3d',
  realTotalUniverse3D: 'real_total_universe_3d',
  realAndromedaBlackHole3D: 'real_andromeda_black_hole_3d',
  realRosetteNebula3D: 'real_rosette_nebula_3d',
  fourDOverview3D: 'four_d_overview_3d',
  fourDOverview2D: 'four_d_overview_2d'
} as const

export type SceneCode = (typeof SCENE_CODES)[keyof typeof SCENE_CODES]

export const SCENE_CODE_VALUES = [
  'real_solar_system_3d',
  'real_solar_system_2d',
  'real_earth_3d',
  'real_total_universe_3d',
  'real_andromeda_black_hole_3d',
  'real_rosette_nebula_3d',
  'four_d_overview_3d',
  'four_d_overview_2d'
] as const satisfies readonly SceneCode[]

export const SCENE_VIEW_KIND_VALUES = ['3d_immersive', '3d_globe', '2d_topdown'] as const
export type SceneViewKind = (typeof SCENE_VIEW_KIND_VALUES)[number]

/** 每次启动固定进入：现实宇宙 → 太阳系 → 3D 大范围总体视角。 */
export const INITIAL_SCENE_CODE: SceneCode = SCENE_CODES.realSolarSystem3D

export const COORDINATE_KIND_VALUES = ['surface_latlon', 'space_xyz', 'anchor'] as const
export type CoordinateKind = (typeof COORDINATE_KIND_VALUES)[number]

export const MOVEMENT_SCOPE_VALUES = ['fixed', 'cross_realm'] as const
export type MovementScope = (typeof MOVEMENT_SCOPE_VALUES)[number]

export const CANON_STATE_VALUES = ['draft', 'provisional', 'canon', 'retired'] as const
export type CanonState = (typeof CANON_STATE_VALUES)[number]

export const CANON_STATE_LABELS_ZH: Readonly<Record<CanonState, string>> = {
  draft: '草稿',
  provisional: '暂定',
  canon: '正典',
  retired: '废弃'
}

export const TIME_KIND_VALUES = ['exact', 'approximate', 'unknown'] as const
export type TimelineTimeKind = (typeof TIME_KIND_VALUES)[number]

export const ARTWORK_MEDIA_ROLE_VALUES = ['primary', 'attachment'] as const
export type ArtworkMediaRole = (typeof ARTWORK_MEDIA_ROLE_VALUES)[number]

export const MEDIA_STATUS_VALUES = ['active', 'trashed'] as const
export type MediaStatus = (typeof MEDIA_STATUS_VALUES)[number]

export const MEDIA_DERIVATIVE_KIND_VALUES = [
  'thumbnail',
  'display',
  'avatar',
  'artwork_preview'
] as const
export type MediaDerivativeKind = (typeof MEDIA_DERIVATIVE_KIND_VALUES)[number]

export const AUDIO_SOURCE_KIND_VALUES = ['bundled', 'imported'] as const
export type AudioSourceKind = (typeof AUDIO_SOURCE_KIND_VALUES)[number]

export const BACKUP_KIND_VALUES = ['database_snapshot', 'full_export'] as const
export type BackupKind = (typeof BACKUP_KIND_VALUES)[number]

/** 初始生命状态预设。数据驱动；页面不得写死状态文案。 */
export const STATUS_PRESETS = [
  { key: 'wandering', label: '闲逛中', iconKey: 'wander', color: '#9BA3B4' },
  { key: 'sleeping', label: '睡觉中', iconKey: 'sleep', color: '#80BFEF' },
  { key: 'exploring', label: '探索中', iconKey: 'explore', color: '#F0B86E' },
  { key: 'thinking', label: '思考中', iconKey: 'think', color: '#D55C91' },
  { key: 'eating', label: '进食中', iconKey: 'eat', color: '#C9D68A' },
  { key: 'playing', label: '玩乐中', iconKey: 'play', color: '#F0B86E' },
  { key: 'alone', label: '独处中', iconKey: 'alone', color: '#9BA3B4' },
  { key: 'gathering', label: '聚会中', iconKey: 'gathering', color: '#D55C91' }
] as const

export type StatusPreset = (typeof STATUS_PRESETS)[number]

/**
 * 地点容量覆盖。未列出的地点使用 places.max_active_characters；
 * 为 null 表示不限制。计数范围是“宇宙层 + 地点”的活动出现记录。
 */
export const PLACE_CAPACITY_BY_CODE: Readonly<Record<string, number>> = {
  [PLACE_CODES.andromedaBlackHole]: 1,
  [PLACE_CODES.rosetteNebula]: 1
}

export const CHARACTER_CREATION_RULES = {
  defaultMovementScope: 'fixed',
  defaultCanonState: 'draft',
  maxNameLength: 80,
  maxSpeciesLength: 80,
  maxBirthdayLength: 120,
  maxMessageLength: 2000,
  placeCapacityByCode: PLACE_CAPACITY_BY_CODE
} as const satisfies {
  defaultMovementScope: MovementScope
  defaultCanonState: CanonState
  maxNameLength: number
  maxSpeciesLength: number
  maxBirthdayLength: number
  maxMessageLength: number
  placeCapacityByCode: Readonly<Record<string, number>>
}

/** 固定 16:9 外壳。主进程和渲染层都必须引用这些值，不能各自写死。 */
export const APP_SHELL = {
  DESIGN_WIDTH: 1600,
  DESIGN_HEIGHT: 900,
  DEFAULT_WINDOW_WIDTH: 1440,
  DEFAULT_WINDOW_HEIGHT: 810,
  MIN_WINDOW_WIDTH: 1280,
  MIN_WINDOW_HEIGHT: 720,
  ASPECT_RATIO: 16 / 9,
  DEEP_SPACE_COLOR: '#05070D',
  PANEL_COLOR: '#0D111B',
  TEXT_PRIMARY_COLOR: '#F4F0E8',
  TEXT_SECONDARY_COLOR: '#9BA3B4',
  ACCENT_WARM_GOLD: '#F0B86E',
  ACCENT_NEBULA_PINK: '#D55C91',
  ACCENT_COOL_BLUE: '#80BFEF',
  MIN_BODY_FONT_PX: 14,
  MIN_CAPTION_FONT_PX: 12
} as const

export const VAULT_FORMAT_VERSION = 1

export const CONTRACT_VERSION = '1.4.0'
