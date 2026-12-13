import {
  FOUR_D_PLACEHOLDER_PLANETS,
  PLACE_CODES,
  REALM_CODES,
  STATUS_PRESETS
} from '@shared/contracts'
import type {
  Artist,
  Artwork,
  ArtworkCharacter,
  CanonState,
  Character,
  CharacterPlacement,
  MovementScope,
  Place,
  PlaceType,
  Quote,
  Realm,
  Scene,
  SettingsSnapshot,
  Status,
  StoryDocument,
  TimelineEvent
} from '@shared/contracts'
import { SCENE_DEFINITIONS } from '@shared/domain'

const CREATED_AT = '2026-11-01T09:00:00.000Z'
const UPDATED_AT = '2026-11-18T21:30:00.000Z'

const uuid = (group: string, index: number): string =>
  `${group}-0000-4000-8000-${String(index).padStart(12, '0')}`

export const MOCK_REALM_IDS = {
  real: uuid('00000000', 1),
  dark: uuid('00000000', 2),
  fourD: uuid('00000000', 3)
} as const

export const MOCK_PLACE_IDS = {
  observableUniverse: uuid('10000000', 1),
  milkyWay: uuid('10000000', 2),
  solarSystem: uuid('10000000', 3),
  sun: uuid('10000000', 4),
  earth: uuid('10000000', 5),
  mars: uuid('10000000', 6),
  solarSystemSpace: uuid('10000000', 7),
  andromedaGalaxy: uuid('10000000', 8),
  andromedaBlackHole: uuid('10000000', 9),
  monoceros: uuid('10000000', 10),
  rosetteNebula: uuid('10000000', 11),
  fourDUniverse: uuid('10000000', 12)
} as const

const FOUR_D_PLANET_PLACE_IDS = FOUR_D_PLACEHOLDER_PLANETS.map((_, index) =>
  uuid('10000000', 13 + index)
)

export const MOCK_SCENE_IDS = {
  realSolarSystem3D: uuid('60000000', 1)
} as const

export const MOCK_STATUS_IDS: Readonly<Record<string, string>> = Object.fromEntries(
  STATUS_PRESETS.map((preset, index) => [preset.key, uuid('20000000', index + 1)])
)

const CHARACTER_IDS = {
  yemi: uuid('30000000', 1),
  lanzhou: uuid('30000000', 2),
  tiya: uuid('30000000', 3),
  shuo: uuid('30000000', 4),
  qiwu: uuid('30000000', 5),
  shabai: uuid('30000000', 6),
  misheng: uuid('30000000', 7),
  xinglan: uuid('30000000', 8),
  ruoque: uuid('30000000', 9),
  lvya: uuid('30000000', 10),
  wuming: uuid('30000000', 11)
} as const

interface PlaceSeed {
  id: string
  realmId: string
  parentId?: string | null
  code: string
  name: string
  placeType: PlaceType
  description?: string
  allowCharacterCreation?: boolean
  maxActiveCharacters?: number | null
  displayColor?: string | null
  sortOrder?: number
}

function makePlace(seed: PlaceSeed): Place {
  return {
    id: seed.id,
    realmId: seed.realmId,
    parentId: seed.parentId ?? null,
    code: seed.code,
    name: seed.name,
    nameEn: null,
    placeType: seed.placeType,
    description: seed.description ?? '',
    allowCharacterCreation: seed.allowCharacterCreation ?? true,
    maxActiveCharacters: seed.maxActiveCharacters ?? null,
    displayColor: seed.displayColor ?? null,
    iconMediaId: null,
    mapConfig: {},
    sortOrder: seed.sortOrder ?? 0,
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
    deletedAt: null
  }
}

interface CharacterSeed {
  id: string
  name: string
  species: string
  statusKey: string
  message: string
  homeRealmId: string
  ageNumber?: number | null
  birthdayText?: string | null
  movementScope?: MovementScope
  canonState?: CanonState
}

function makeCharacter(seed: CharacterSeed): Character {
  const statusId = MOCK_STATUS_IDS[seed.statusKey]
  if (!statusId) throw new Error(`mock 状态缺失：${seed.statusKey}`)

  return {
    id: seed.id,
    name: seed.name,
    species: seed.species,
    avatarMediaId: null,
    ageNumber: seed.ageNumber ?? null,
    birthdayText: seed.birthdayText ?? null,
    message: seed.message,
    currentStatusId: statusId,
    homeRealmId: seed.homeRealmId,
    movementScope: seed.movementScope ?? 'fixed',
    canonState: seed.canonState ?? 'canon',
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
    deletedAt: null
  }
}

type PlacementSeed =
  | {
      id: string
      characterId: string
      realmId: string
      placeId: string
      kind: 'surface'
      latitude: number
      longitude: number
      altitudeKm?: number | null
    }
  | {
      id: string
      characterId: string
      realmId: string
      placeId: string
      kind: 'space'
      sceneId: string
      x: number
      y: number
      z: number
    }
  | {
      id: string
      characterId: string
      realmId: string
      placeId: string
      kind: 'anchor'
    }

function makePlacement(seed: PlacementSeed): CharacterPlacement {
  return {
    id: seed.id,
    characterId: seed.characterId,
    realmId: seed.realmId,
    placeId: seed.placeId,
    coordinateKind:
      seed.kind === 'surface' ? 'surface_latlon' : seed.kind === 'space' ? 'space_xyz' : 'anchor',
    latitude: seed.kind === 'surface' ? seed.latitude : null,
    longitude: seed.kind === 'surface' ? seed.longitude : null,
    altitudeKm: seed.kind === 'surface' ? (seed.altitudeKm ?? null) : null,
    sceneId: seed.kind === 'space' ? seed.sceneId : null,
    positionX: seed.kind === 'space' ? seed.x : null,
    positionY: seed.kind === 'space' ? seed.y : null,
    positionZ: seed.kind === 'space' ? seed.z : null,
    createdAt: CREATED_AT,
    endedAt: null
  }
}

export const MOCK_REALMS: Realm[] = [
  {
    id: MOCK_REALM_IDS.real,
    code: REALM_CODES.real,
    name: '现实宇宙',
    mode: 'base',
    baseRealmId: null,
    themeKey: 'real',
    defaultPlaylistId: null,
    description: '可观测宇宙及其中的所有地点。',
    sortOrder: 1,
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT
  },
  {
    id: MOCK_REALM_IDS.dark,
    code: REALM_CODES.dark,
    name: '暗宇宙',
    mode: 'mirror_overlay',
    baseRealmId: MOCK_REALM_IDS.real,
    themeKey: 'dark',
    defaultPlaylistId: null,
    description: '现实地点的镜像覆盖层，角色独立。',
    sortOrder: 2,
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT
  },
  {
    id: MOCK_REALM_IDS.fourD,
    code: REALM_CODES.fourD,
    name: '四维宇宙',
    mode: 'independent',
    baseRealmId: null,
    themeKey: 'four_d',
    defaultPlaylistId: null,
    description: '独立宇宙，只使用自己的地点。',
    sortOrder: 3,
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT
  }
]

export const MOCK_PLACES: Place[] = [
  makePlace({
    id: MOCK_PLACE_IDS.observableUniverse,
    realmId: MOCK_REALM_IDS.real,
    code: PLACE_CODES.observableUniverse,
    name: '可观测宇宙',
    placeType: 'universe',
    description: '从地球能观测到的全部空间。',
    allowCharacterCreation: false,
    sortOrder: 1
  }),
  makePlace({
    id: MOCK_PLACE_IDS.milkyWay,
    realmId: MOCK_REALM_IDS.real,
    parentId: MOCK_PLACE_IDS.observableUniverse,
    code: PLACE_CODES.milkyWay,
    name: '银河系',
    placeType: 'galaxy',
    allowCharacterCreation: false,
    sortOrder: 2
  }),
  makePlace({
    id: MOCK_PLACE_IDS.solarSystem,
    realmId: MOCK_REALM_IDS.real,
    parentId: MOCK_PLACE_IDS.milkyWay,
    code: PLACE_CODES.solarSystem,
    name: '太阳系',
    placeType: 'star_system',
    sortOrder: 3
  }),
  makePlace({
    id: MOCK_PLACE_IDS.sun,
    realmId: MOCK_REALM_IDS.real,
    parentId: MOCK_PLACE_IDS.solarSystem,
    code: PLACE_CODES.sun,
    name: '太阳',
    placeType: 'star',
    allowCharacterCreation: false,
    sortOrder: 4
  }),
  makePlace({
    id: MOCK_PLACE_IDS.earth,
    realmId: MOCK_REALM_IDS.real,
    parentId: MOCK_PLACE_IDS.solarSystem,
    code: PLACE_CODES.earth,
    name: '地球',
    placeType: 'planet',
    sortOrder: 5
  }),
  makePlace({
    id: MOCK_PLACE_IDS.mars,
    realmId: MOCK_REALM_IDS.real,
    parentId: MOCK_PLACE_IDS.solarSystem,
    code: PLACE_CODES.mars,
    name: '火星',
    placeType: 'planet',
    allowCharacterCreation: false,
    sortOrder: 6
  }),
  makePlace({
    id: MOCK_PLACE_IDS.solarSystemSpace,
    realmId: MOCK_REALM_IDS.real,
    parentId: MOCK_PLACE_IDS.solarSystem,
    code: PLACE_CODES.solarSystemSpace,
    name: '太阳系空间',
    placeType: 'space_zone',
    sortOrder: 7
  }),
  makePlace({
    id: MOCK_PLACE_IDS.andromedaGalaxy,
    realmId: MOCK_REALM_IDS.real,
    parentId: MOCK_PLACE_IDS.observableUniverse,
    code: PLACE_CODES.andromedaGalaxy,
    name: '仙女座星系',
    placeType: 'galaxy',
    allowCharacterCreation: false,
    sortOrder: 8
  }),
  makePlace({
    id: MOCK_PLACE_IDS.andromedaBlackHole,
    realmId: MOCK_REALM_IDS.real,
    parentId: MOCK_PLACE_IDS.andromedaGalaxy,
    code: PLACE_CODES.andromedaBlackHole,
    name: '仙女座中心黑洞',
    placeType: 'black_hole',
    description: '界面显示名为 J0040+41，容量 1。',
    maxActiveCharacters: 1,
    sortOrder: 9
  }),
  makePlace({
    id: MOCK_PLACE_IDS.monoceros,
    realmId: MOCK_REALM_IDS.real,
    parentId: MOCK_PLACE_IDS.observableUniverse,
    code: PLACE_CODES.monoceros,
    name: '麒麟座',
    placeType: 'constellation',
    allowCharacterCreation: false,
    sortOrder: 10
  }),
  makePlace({
    id: MOCK_PLACE_IDS.rosetteNebula,
    realmId: MOCK_REALM_IDS.real,
    parentId: MOCK_PLACE_IDS.monoceros,
    code: PLACE_CODES.rosetteNebula,
    name: '玫瑰星云',
    placeType: 'nebula',
    maxActiveCharacters: 1,
    sortOrder: 11
  }),
  makePlace({
    id: MOCK_PLACE_IDS.fourDUniverse,
    realmId: MOCK_REALM_IDS.fourD,
    code: PLACE_CODES.fourDUniverse,
    name: '四维宇宙',
    placeType: 'universe',
    allowCharacterCreation: false,
    sortOrder: 12
  }),
  ...FOUR_D_PLACEHOLDER_PLANETS.map((planet, index) =>
    makePlace({
      id: FOUR_D_PLANET_PLACE_IDS[index] ?? '',
      realmId: MOCK_REALM_IDS.fourD,
      parentId: MOCK_PLACE_IDS.fourDUniverse,
      code: planet.code,
      name: planet.name,
      placeType: 'planet',
      sortOrder: 13 + index
    })
  )
]

/** 场景记录来自共享场景注册表；页面只读，不写死场景分支。 */
export const MOCK_SCENES: Scene[] = SCENE_DEFINITIONS.map((definition, index) => ({
  id: index === 0 ? MOCK_SCENE_IDS.realSolarSystem3D : uuid('60000000', index + 1),
  code: definition.code,
  name: definition.name,
  viewKind: definition.viewKind,
  rootPlaceId: definition.rootPlaceCode
    ? (MOCK_PLACES.find((place) => place.code === definition.rootPlaceCode)?.id ?? null)
    : null,
  isInitial: definition.isInitial,
  supportsDarkTheme: definition.supportsDarkTheme,
  cameraConfig: {
    initialPosition: [0, 0, 0],
    target: [0, 0, 0],
    minDistance: 1,
    maxDistance: 100,
    allowUserRotate: true,
    allowFreeFlight: false
  },
  visualConfig: {
    backgroundColor: '#05070D',
    supportsDarkTheme: definition.supportsDarkTheme,
    highlightCodes: []
  },
  sortOrder: index + 1,
  enabled: true
}))

export const MOCK_STATUSES: Status[] = STATUS_PRESETS.map((preset, index) => ({
  id: MOCK_STATUS_IDS[preset.key] ?? '',
  key: preset.key,
  label: preset.label,
  iconKey: preset.iconKey,
  color: preset.color,
  sortOrder: index + 1,
  enabled: true
}))

export const MOCK_CHARACTERS: Character[] = [
  makeCharacter({
    id: CHARACTER_IDS.yemi,
    name: '夜弥',
    species: '星海游灵',
    statusKey: 'wandering',
    message: '在潮汐之间收集没有名字的光。',
    homeRealmId: MOCK_REALM_IDS.real,
    ageNumber: 217,
    birthdayText: '星历 218 年 4 月 12 日'
  }),
  makeCharacter({
    id: CHARACTER_IDS.lanzhou,
    name: '岚舟',
    species: '人类',
    statusKey: 'exploring',
    message: '把太阳系当作一张还没画完的航海图。',
    homeRealmId: MOCK_REALM_IDS.real,
    ageNumber: 29,
    birthdayText: '第二纪 07 年 11 月 3 日'
  }),
  makeCharacter({
    id: CHARACTER_IDS.tiya,
    name: '缇亚',
    species: '机械生命',
    statusKey: 'thinking',
    message: '我在计算一朵云真正消失的时间。',
    homeRealmId: MOCK_REALM_IDS.real
  }),
  makeCharacter({
    id: CHARACTER_IDS.shuo,
    name: '朔',
    species: '深空观测者',
    statusKey: 'alone',
    message: '所有遥望都值得被记录。',
    homeRealmId: MOCK_REALM_IDS.real,
    ageNumber: 44
  }),
  makeCharacter({
    id: CHARACTER_IDS.qiwu,
    name: '栖梧',
    species: '雾栖族',
    statusKey: 'sleeping',
    message: '这里的星尘落得很慢。',
    homeRealmId: MOCK_REALM_IDS.real,
    birthdayText: '雾历 113 年'
  }),
  makeCharacter({
    id: CHARACTER_IDS.shabai,
    name: '砂白',
    species: '星尘体',
    statusKey: 'gathering',
    message: '靠近一点，光会变得很重。',
    homeRealmId: MOCK_REALM_IDS.real
  }),
  makeCharacter({
    id: CHARACTER_IDS.misheng,
    name: '弥生',
    species: '回声体',
    statusKey: 'wandering',
    message: '镜子里也有一个我，在这里等你。',
    homeRealmId: MOCK_REALM_IDS.dark
  }),
  makeCharacter({
    id: CHARACTER_IDS.xinglan,
    name: '星澜',
    species: '四维回响',
    statusKey: 'playing',
    message: '第四面墙外，还有第五种颜色。',
    homeRealmId: MOCK_REALM_IDS.fourD
  }),
  makeCharacter({
    id: CHARACTER_IDS.ruoque,
    name: '若缺',
    species: '折叠者',
    statusKey: 'thinking',
    message: '缺口不是损坏，是通道。',
    homeRealmId: MOCK_REALM_IDS.fourD
  }),
  makeCharacter({
    id: CHARACTER_IDS.lvya,
    name: '旅鸦',
    species: '跨层旅人',
    statusKey: 'exploring',
    message: '每一层宇宙都有不同的风。',
    homeRealmId: MOCK_REALM_IDS.real,
    movementScope: 'cross_realm'
  }),
  makeCharacter({
    id: CHARACTER_IDS.wuming,
    name: '无铭',
    species: '未定形',
    statusKey: 'wandering',
    message: '还没有决定要落在哪一颗星上。',
    homeRealmId: MOCK_REALM_IDS.real,
    canonState: 'draft'
  })
]

export const MOCK_PLACEMENTS: CharacterPlacement[] = [
  makePlacement({
    id: uuid('40000000', 1),
    characterId: CHARACTER_IDS.yemi,
    realmId: MOCK_REALM_IDS.real,
    placeId: MOCK_PLACE_IDS.earth,
    kind: 'surface',
    latitude: 31.2304,
    longitude: 121.4737
  }),
  makePlacement({
    id: uuid('40000000', 2),
    characterId: CHARACTER_IDS.lanzhou,
    realmId: MOCK_REALM_IDS.real,
    placeId: MOCK_PLACE_IDS.solarSystemSpace,
    kind: 'space',
    sceneId: MOCK_SCENE_IDS.realSolarSystem3D,
    x: 0.35,
    y: -0.12,
    z: 0.28
  }),
  makePlacement({
    id: uuid('40000000', 3),
    characterId: CHARACTER_IDS.tiya,
    realmId: MOCK_REALM_IDS.real,
    placeId: MOCK_PLACE_IDS.solarSystemSpace,
    kind: 'space',
    sceneId: MOCK_SCENE_IDS.realSolarSystem3D,
    x: -0.18,
    y: 0.24,
    z: 0.42
  }),
  makePlacement({
    id: uuid('40000000', 4),
    characterId: CHARACTER_IDS.shuo,
    realmId: MOCK_REALM_IDS.real,
    placeId: MOCK_PLACE_IDS.andromedaGalaxy,
    kind: 'anchor'
  }),
  makePlacement({
    id: uuid('40000000', 5),
    characterId: CHARACTER_IDS.qiwu,
    realmId: MOCK_REALM_IDS.real,
    placeId: MOCK_PLACE_IDS.rosetteNebula,
    kind: 'anchor'
  }),
  makePlacement({
    id: uuid('40000000', 6),
    characterId: CHARACTER_IDS.shabai,
    realmId: MOCK_REALM_IDS.real,
    placeId: MOCK_PLACE_IDS.andromedaBlackHole,
    kind: 'anchor'
  }),
  makePlacement({
    id: uuid('40000000', 7),
    characterId: CHARACTER_IDS.misheng,
    realmId: MOCK_REALM_IDS.dark,
    placeId: MOCK_PLACE_IDS.earth,
    kind: 'surface',
    latitude: 31.2304,
    longitude: 121.4737
  }),
  makePlacement({
    id: uuid('40000000', 8),
    characterId: CHARACTER_IDS.xinglan,
    realmId: MOCK_REALM_IDS.fourD,
    placeId: FOUR_D_PLANET_PLACE_IDS[0] ?? MOCK_PLACE_IDS.fourDUniverse,
    kind: 'anchor'
  }),
  makePlacement({
    id: uuid('40000000', 9),
    characterId: CHARACTER_IDS.ruoque,
    realmId: MOCK_REALM_IDS.fourD,
    placeId: FOUR_D_PLANET_PLACE_IDS[1] ?? MOCK_PLACE_IDS.fourDUniverse,
    kind: 'anchor'
  }),
  makePlacement({
    id: uuid('40000000', 10),
    characterId: CHARACTER_IDS.lvya,
    realmId: MOCK_REALM_IDS.real,
    placeId: MOCK_PLACE_IDS.solarSystemSpace,
    kind: 'space',
    sceneId: MOCK_SCENE_IDS.realSolarSystem3D,
    x: -0.4,
    y: 0.2,
    z: 0.1
  })
]

export const MOCK_QUOTES: Quote[] = [
  {
    id: uuid('50000000', 1),
    characterId: CHARACTER_IDS.yemi,
    content: '如果一颗星忘了自己的名字，我会替它记住。',
    sortOrder: 1
  },
  {
    id: uuid('50000000', 2),
    characterId: CHARACTER_IDS.yemi,
    content: '别急着把光收进口袋，先看它落下去的方向。',
    sortOrder: 2
  },
  {
    id: uuid('50000000', 3),
    characterId: CHARACTER_IDS.qiwu,
    content: '睡着的时候，星云会替我呼吸。',
    sortOrder: 1
  },
  {
    id: uuid('50000000', 4),
    characterId: CHARACTER_IDS.shabai,
    content: '重量也是可以被光温柔包住的。',
    sortOrder: 1
  },
  {
    id: uuid('50000000', 5),
    characterId: CHARACTER_IDS.lvya,
    content: '走过所有宇宙之后，我还是最喜欢回来这里。',
    sortOrder: 1
  }
]

const storyContent = (text: string): string =>
  JSON.stringify({
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text }] }]
  })

export const MOCK_STORIES: StoryDocument[] = [
  {
    id: uuid('90000000', 1),
    characterId: CHARACTER_IDS.yemi,
    title: '在潮汐之间',
    stageLabel: '少年期',
    contentJson: storyContent(
      '夜弥第一次学会辨认光的时候，整片海面都安静了下来。她把手伸进潮水里，捞起一枚还没有名字的星屑。'
    ),
    sortOrder: 1,
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
    deletedAt: null
  },
  {
    id: uuid('90000000', 2),
    characterId: CHARACTER_IDS.yemi,
    title: '名字的收容所',
    stageLabel: '旅居期',
    contentJson: storyContent(
      '她在海岸边建起一间小屋，专门收留被遗忘的名字。每个名字都需要一盏灯，于是屋顶慢慢亮成了星座。'
    ),
    sortOrder: 2,
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
    deletedAt: null
  },
  {
    id: uuid('90000000', 3),
    characterId: CHARACTER_IDS.yemi,
    title: '光落下的方向',
    stageLabel: '观测期',
    contentJson: storyContent(
      '学会放手之后，她开始记录光的落点。那些落点连起来，是一张只属于她自己的航海图。'
    ),
    sortOrder: 3,
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
    deletedAt: null
  },
  {
    id: uuid('90000000', 6),
    characterId: CHARACTER_IDS.yemi,
    title: '无人认领的光',
    stageLabel: '游历期',
    contentJson: storyContent('她沿着海岸一路向北，收集那些没有人认领的光，并把它们排成一列。'),
    sortOrder: 4,
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
    deletedAt: null
  },
  {
    id: uuid('90000000', 7),
    characterId: CHARACTER_IDS.yemi,
    title: '海的另一种颜色',
    stageLabel: '回望期',
    contentJson: storyContent('回到小屋时，海已经换了一种颜色。她把这件事写进册子的最后一行。'),
    sortOrder: 5,
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
    deletedAt: null
  },
  {
    id: uuid('90000000', 8),
    characterId: CHARACTER_IDS.yemi,
    title: '风把名字吹散',
    stageLabel: '现在',
    contentJson: storyContent(
      '有风从窗口进来，吹散了几页纸。她不急着捡，只是看着名字们在光里重新排列。'
    ),
    sortOrder: 6,
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
    deletedAt: null
  },
  {
    id: uuid('90000000', 4),
    characterId: CHARACTER_IDS.lanzhou,
    title: '航海图的起点',
    stageLabel: '启程',
    contentJson: storyContent(
      '岚舟把太阳系摊开在桌面上，用铅笔圈出一颗蓝色的行星，又在旁边写下一行小字：先去这里。'
    ),
    sortOrder: 1,
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
    deletedAt: null
  },
  {
    id: uuid('90000000', 5),
    characterId: CHARACTER_IDS.qiwu,
    title: '雾中睡眠',
    stageLabel: '无阶段',
    contentJson: storyContent('栖梧在星尘里睡去，梦见的是一整片会呼吸的星云。'),
    sortOrder: 1,
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
    deletedAt: null
  }
]

export const MOCK_TIMELINE_EVENTS: TimelineEvent[] = [
  {
    id: uuid('a0000000', 1),
    characterId: CHARACTER_IDS.yemi,
    title: '第一次醒来',
    description: '在潮汐最浅的地方睁开眼，记住了第一束光的样子。',
    timeDisplay: '星历 218 年 4 月 12 日',
    timeKind: 'exact',
    sortIndex: 1,
    placeId: MOCK_PLACE_IDS.earth,
    storyDocumentId: uuid('90000000', 1),
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
    deletedAt: null
  },
  {
    id: uuid('a0000000', 2),
    characterId: CHARACTER_IDS.yemi,
    title: '加入星海观测站',
    description: '开始系统记录无名光点，并把它们写进自己的册子。',
    timeDisplay: '星历 240 年前后',
    timeKind: 'approximate',
    sortIndex: 2,
    placeId: MOCK_PLACE_IDS.solarSystemSpace,
    storyDocumentId: uuid('90000000', 2),
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
    deletedAt: null
  },
  {
    id: uuid('a0000000', 3),
    characterId: CHARACTER_IDS.yemi,
    title: '小屋亮成星座',
    description: '收留的名字多到需要第二盏灯。',
    timeDisplay: '星历 302 年',
    timeKind: 'unknown',
    sortIndex: 3,
    placeId: MOCK_PLACE_IDS.earth,
    storyDocumentId: uuid('90000000', 3),
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
    deletedAt: null
  },
  {
    id: uuid('a0000000', 5),
    characterId: CHARACTER_IDS.yemi,
    title: '第二次远航',
    description: '沿着海岸向北，收集无人认领的光。',
    timeDisplay: '星历 318 年',
    timeKind: 'approximate',
    sortIndex: 4,
    placeId: MOCK_PLACE_IDS.earth,
    storyDocumentId: uuid('90000000', 6),
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
    deletedAt: null
  },
  {
    id: uuid('a0000000', 6),
    characterId: CHARACTER_IDS.yemi,
    title: '遇见旅鸦',
    description: '在太阳系空间交换各自记住的名字。',
    timeDisplay: '星历 330 年',
    timeKind: 'unknown',
    sortIndex: 5,
    placeId: MOCK_PLACE_IDS.solarSystemSpace,
    storyDocumentId: uuid('90000000', 7),
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
    deletedAt: null
  },
  {
    id: uuid('a0000000', 7),
    characterId: CHARACTER_IDS.yemi,
    title: '小屋的第二盏灯',
    description: '为了让更远的名字也能被看见。',
    timeDisplay: '星历 340 年',
    timeKind: 'unknown',
    sortIndex: 6,
    placeId: MOCK_PLACE_IDS.earth,
    storyDocumentId: uuid('90000000', 8),
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
    deletedAt: null
  },
  {
    id: uuid('a0000000', 4),
    characterId: CHARACTER_IDS.lanzhou,
    title: '出生于环日轨道站',
    description: '第一次透过舷窗看见太阳时，他决定要做一名航海者。',
    timeDisplay: '第二纪 07 年 11 月 3 日',
    timeKind: 'exact',
    sortIndex: 1,
    placeId: MOCK_PLACE_IDS.solarSystemSpace,
    storyDocumentId: uuid('90000000', 4),
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
    deletedAt: null
  }
]

export const MOCK_ARTISTS: Artist[] = [
  {
    id: uuid('70000000', 1),
    name: '星栖',
    contact: '本地画师 · 仅记录',
    notes: '常用冷蓝色调的深空场景。',
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT
  },
  {
    id: uuid('70000000', 2),
    name: '白鹿',
    contact: null,
    notes: '擅长人物侧影与水汽质感。',
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT
  }
]

export const MOCK_ARTWORKS: Artwork[] = [
  {
    id: uuid('80000000', 1),
    title: '夜航图',
    artistId: uuid('70000000', 1),
    dateDisplay: '2026-03-12',
    priceMinor: null,
    currencyCode: null,
    licenseText: '仅在本档案内展示。',
    commissionStatus: '已完成',
    notes: '第一张正式约稿。',
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
    deletedAt: null
  },
  {
    id: uuid('80000000', 2),
    title: '潮汐信笺',
    artistId: uuid('70000000', 2),
    dateDisplay: '2026-06-08',
    priceMinor: 48000,
    currencyCode: 'CNY',
    licenseText: '仅在本档案内展示。',
    commissionStatus: '已完成',
    notes: null,
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
    deletedAt: null
  },
  {
    id: uuid('80000000', 3),
    title: '星海回望',
    artistId: null,
    dateDisplay: '草图阶段',
    priceMinor: null,
    currencyCode: null,
    licenseText: null,
    commissionStatus: '草稿',
    notes: '待补充正式稿件。',
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
    deletedAt: null
  },
  {
    id: uuid('80000000', 5),
    title: '潮下森林',
    artistId: uuid('70000000', 2),
    dateDisplay: '2026-04-02',
    priceMinor: null,
    currencyCode: null,
    licenseText: '仅在本档案内展示。',
    commissionStatus: '已完成',
    notes: null,
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
    deletedAt: null
  },
  {
    id: uuid('80000000', 6),
    title: '第一盏灯',
    artistId: uuid('70000000', 1),
    dateDisplay: '2026-05-19',
    priceMinor: null,
    currencyCode: null,
    licenseText: '仅在本档案内展示。',
    commissionStatus: '已完成',
    notes: null,
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
    deletedAt: null
  },
  {
    id: uuid('80000000', 7),
    title: '无名光的观测记录',
    artistId: null,
    dateDisplay: '2026-07-01',
    priceMinor: null,
    currencyCode: null,
    licenseText: null,
    commissionStatus: '草稿',
    notes: '占位稿，等待正式画面。',
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
    deletedAt: null
  },
  {
    id: uuid('80000000', 4),
    title: '环日轨道站',
    artistId: uuid('70000000', 1),
    dateDisplay: '2026-08-20',
    priceMinor: null,
    currencyCode: null,
    licenseText: '仅在本档案内展示。',
    commissionStatus: '已完成',
    notes: null,
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT,
    deletedAt: null
  }
]

export const MOCK_ARTWORK_CHARACTERS: ArtworkCharacter[] = [
  { artworkId: uuid('80000000', 1), characterId: CHARACTER_IDS.yemi },
  { artworkId: uuid('80000000', 2), characterId: CHARACTER_IDS.yemi },
  { artworkId: uuid('80000000', 3), characterId: CHARACTER_IDS.yemi },
  { artworkId: uuid('80000000', 5), characterId: CHARACTER_IDS.yemi },
  { artworkId: uuid('80000000', 6), characterId: CHARACTER_IDS.yemi },
  { artworkId: uuid('80000000', 7), characterId: CHARACTER_IDS.yemi },
  { artworkId: uuid('80000000', 4), characterId: CHARACTER_IDS.lanzhou }
]

export const MOCK_SETTINGS_SNAPSHOT: SettingsSnapshot = {
  profile: {
    id: 'singleton',
    displayName: '未命名旅人',
    signature: '在星海之间记录名字。',
    bio: '本地单用户档案，不登录、不上传。',
    avatarMediaId: null,
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT
  },
  settings: {
    id: 'singleton',
    uiBrightness: 100,
    sceneBrightness: 82,
    musicVolume: 60,
    currentPlaylistId: null,
    currentTrackId: null,
    createdAt: CREATED_AT,
    updatedAt: UPDATED_AT
  }
}

/** 创建覆盖层的默认落点：当前场景（现实宇宙 · 太阳系空间）。 */
export const MOCK_DEFAULT_CREATE_TARGET = {
  realmId: MOCK_REALM_IDS.real,
  placeId: MOCK_PLACE_IDS.solarSystemSpace,
  sceneId: MOCK_SCENE_IDS.realSolarSystem3D
} as const
