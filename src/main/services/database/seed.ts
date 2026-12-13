import { randomUUID } from 'node:crypto'
import {
  FOUR_D_PLACEHOLDER_PLANETS,
  PLACE_CODES,
  REALM_CODES,
  SCENE_CODES,
  STATUS_PRESETS
} from '../../../shared/contracts/constants'
import type { DatabaseHandle } from './connection'

interface RealmSeedRow {
  code: string
  name: string
  mode: string
  baseCode: string | null
  themeKey: string
  description: string
  sortOrder: number
}

const REALM_SEEDS: readonly RealmSeedRow[] = [
  {
    code: REALM_CODES.real,
    name: '现实可观测宇宙',
    mode: 'base',
    baseCode: null,
    themeKey: 'realm-real',
    description: '现实宇宙基底层。',
    sortOrder: 0
  },
  {
    code: REALM_CODES.dark,
    name: '暗宇宙',
    mode: 'mirror_overlay',
    baseCode: REALM_CODES.real,
    themeKey: 'realm-dark',
    description: '现实层的镜像覆盖层，复用现实地点。',
    sortOrder: 1
  },
  {
    code: REALM_CODES.fourD,
    name: '四维平行宇宙',
    mode: 'independent',
    baseCode: null,
    themeKey: 'realm-four-d',
    description: '独立宇宙，目前只有星球。',
    sortOrder: 2
  }
]

interface PlaceSeedRow {
  code: string
  name: string
  nameEn?: string
  placeType: string
  parentCode?: string
  allowCharacterCreation?: boolean
  maxActiveCharacters?: number | null
  displayColor?: string
  description?: string
  sortOrder?: number
}

const REAL_PLACES: readonly PlaceSeedRow[] = [
  {
    code: PLACE_CODES.observableUniverse,
    name: '现实可观测宇宙',
    placeType: 'universe',
    description: '现实宇宙根地点。',
    sortOrder: 0
  },
  {
    code: PLACE_CODES.milkyWay,
    name: '银河系',
    placeType: 'galaxy',
    parentCode: PLACE_CODES.observableUniverse,
    sortOrder: 10
  },
  {
    code: PLACE_CODES.solarSystem,
    name: '太阳系',
    placeType: 'star_system',
    parentCode: PLACE_CODES.milkyWay,
    sortOrder: 10
  },
  {
    code: PLACE_CODES.sun,
    name: '太阳',
    placeType: 'star',
    parentCode: PLACE_CODES.solarSystem,
    sortOrder: 10
  },
  {
    code: PLACE_CODES.mercury,
    name: '水星',
    placeType: 'planet',
    parentCode: PLACE_CODES.solarSystem,
    sortOrder: 20
  },
  {
    code: PLACE_CODES.venus,
    name: '金星',
    placeType: 'planet',
    parentCode: PLACE_CODES.solarSystem,
    sortOrder: 30
  },
  {
    code: PLACE_CODES.earth,
    name: '地球',
    nameEn: 'Earth',
    placeType: 'planet',
    parentCode: PLACE_CODES.solarSystem,
    allowCharacterCreation: true,
    sortOrder: 40
  },
  {
    code: PLACE_CODES.mars,
    name: '火星',
    placeType: 'planet',
    parentCode: PLACE_CODES.solarSystem,
    sortOrder: 50
  },
  {
    code: PLACE_CODES.jupiter,
    name: '木星',
    placeType: 'planet',
    parentCode: PLACE_CODES.solarSystem,
    sortOrder: 60
  },
  {
    code: PLACE_CODES.saturn,
    name: '土星',
    placeType: 'planet',
    parentCode: PLACE_CODES.solarSystem,
    sortOrder: 70
  },
  {
    code: PLACE_CODES.uranus,
    name: '天王星',
    placeType: 'planet',
    parentCode: PLACE_CODES.solarSystem,
    sortOrder: 80
  },
  {
    code: PLACE_CODES.neptune,
    name: '海王星',
    placeType: 'planet',
    parentCode: PLACE_CODES.solarSystem,
    sortOrder: 90
  },
  {
    code: PLACE_CODES.solarSystemSpace,
    name: '太阳系空间',
    placeType: 'space_zone',
    parentCode: PLACE_CODES.solarSystem,
    allowCharacterCreation: true,
    sortOrder: 100
  },
  {
    code: PLACE_CODES.andromedaGalaxy,
    name: '仙女座星系',
    placeType: 'galaxy',
    parentCode: PLACE_CODES.observableUniverse,
    sortOrder: 20
  },
  {
    code: PLACE_CODES.andromedaBlackHole,
    name: 'J0040+41',
    nameEn: 'Andromeda Central Black Hole',
    placeType: 'black_hole',
    parentCode: PLACE_CODES.andromedaGalaxy,
    allowCharacterCreation: true,
    maxActiveCharacters: 1,
    displayColor: '#F0B86E',
    description: '仙女座中心黑洞；界面显示名 J0040+41。',
    sortOrder: 10
  },
  {
    code: PLACE_CODES.monoceros,
    name: '麒麟座',
    placeType: 'constellation',
    parentCode: PLACE_CODES.observableUniverse,
    sortOrder: 30
  },
  {
    code: PLACE_CODES.rosetteNebula,
    name: '玫瑰星云',
    placeType: 'nebula',
    parentCode: PLACE_CODES.monoceros,
    allowCharacterCreation: true,
    maxActiveCharacters: 1,
    displayColor: '#D55C91',
    sortOrder: 10
  }
]

const CAMERA_JSON = JSON.stringify({
  initialPosition: [0, 8, 14],
  target: [0, 0, 0],
  minDistance: 4,
  maxDistance: 24,
  allowUserRotate: true,
  allowFreeFlight: false
})

const SCENE_SEEDS = [
  {
    code: SCENE_CODES.realSolarSystem3D,
    name: '太阳系 3D 大范围总体视角',
    viewKind: '3d_immersive',
    rootPlaceCode: PLACE_CODES.solarSystem,
    isInitial: true,
    supportsDarkTheme: true,
    sortOrder: 10
  },
  {
    code: SCENE_CODES.realSolarSystem2D,
    name: '太阳系 2D 俯视图',
    viewKind: '2d_topdown',
    rootPlaceCode: PLACE_CODES.solarSystem,
    isInitial: false,
    supportsDarkTheme: true,
    sortOrder: 20
  },
  {
    code: SCENE_CODES.realEarth3D,
    name: '地球 3D',
    viewKind: '3d_globe',
    rootPlaceCode: PLACE_CODES.earth,
    isInitial: false,
    supportsDarkTheme: true,
    sortOrder: 30
  },
  {
    code: SCENE_CODES.realTotalUniverse3D,
    name: '总宇宙视角',
    viewKind: '3d_immersive',
    rootPlaceCode: null,
    isInitial: false,
    supportsDarkTheme: false,
    sortOrder: 40
  },
  {
    code: SCENE_CODES.realAndromedaBlackHole3D,
    name: '仙女座中心黑洞',
    viewKind: '3d_immersive',
    rootPlaceCode: PLACE_CODES.andromedaBlackHole,
    isInitial: false,
    supportsDarkTheme: true,
    sortOrder: 50
  },
  {
    code: SCENE_CODES.realRosetteNebula3D,
    name: '玫瑰星云',
    viewKind: '3d_immersive',
    rootPlaceCode: PLACE_CODES.rosetteNebula,
    isInitial: false,
    supportsDarkTheme: true,
    sortOrder: 60
  },
  {
    code: SCENE_CODES.fourDOverview3D,
    name: '四维宇宙 3D 总览',
    viewKind: '3d_immersive',
    rootPlaceCode: PLACE_CODES.fourDUniverse,
    isInitial: false,
    supportsDarkTheme: false,
    sortOrder: 70
  },
  {
    code: SCENE_CODES.fourDOverview2D,
    name: '四维宇宙 2D 俯视图',
    viewKind: '2d_topdown',
    rootPlaceCode: PLACE_CODES.fourDUniverse,
    isInitial: false,
    supportsDarkTheme: false,
    sortOrder: 80
  }
] as const

function realmIdByCode(db: DatabaseHandle, code: string): string {
  const row = db.prepare('SELECT id FROM realms WHERE code = ?').get(code) as
    { id: string } | undefined
  if (!row) throw new Error(`宇宙层种子缺失：${code}`)
  return row.id
}

function ensureRealm(db: DatabaseHandle, seed: RealmSeedRow): string {
  const existing = db.prepare('SELECT id FROM realms WHERE code = ?').get(seed.code) as
    { id: string } | undefined
  if (existing) return existing.id

  const id = randomUUID()
  const now = new Date().toISOString()
  db.prepare(
    `INSERT INTO realms (id, code, name, mode, base_realm_id, theme_key, description, sort_order, created_at, updated_at)
     VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?, ?)`
  ).run(
    id,
    seed.code,
    seed.name,
    seed.mode,
    seed.themeKey,
    seed.description,
    seed.sortOrder,
    now,
    now
  )
  return id
}

function ensurePlace(
  db: DatabaseHandle,
  realmId: string,
  seed: PlaceSeedRow,
  parentId: string | null
): string {
  const existing = db
    .prepare('SELECT id FROM places WHERE realm_id = ? AND code = ?')
    .get(realmId, seed.code) as { id: string } | undefined
  if (existing) return existing.id

  const id = randomUUID()
  const now = new Date().toISOString()
  db.prepare(
    `INSERT INTO places (
       id, realm_id, parent_id, code, name, name_en, place_type, description,
       allow_character_creation, max_active_characters, display_color,
       map_config_json, sort_order, created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '{}', ?, ?, ?)`
  ).run(
    id,
    realmId,
    parentId,
    seed.code,
    seed.name,
    seed.nameEn ?? null,
    seed.placeType,
    seed.description ?? '',
    seed.allowCharacterCreation ? 1 : 0,
    seed.maxActiveCharacters ?? null,
    seed.displayColor ?? null,
    seed.sortOrder ?? 0,
    now,
    now
  )
  return id
}

function ensureScene(
  db: DatabaseHandle,
  seed: (typeof SCENE_SEEDS)[number],
  rootPlaceId: string | null
): string {
  const existing = db.prepare('SELECT id FROM scenes WHERE code = ?').get(seed.code) as
    { id: string } | undefined
  if (existing) return existing.id

  const id = randomUUID()
  const now = new Date().toISOString()
  db.prepare(
    `INSERT INTO scenes (
       id, code, name, view_kind, root_place_id, is_initial, supports_dark_theme,
       camera_config_json, visual_config_json, sort_order, enabled, created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
  ).run(
    id,
    seed.code,
    seed.name,
    seed.viewKind,
    rootPlaceId,
    seed.isInitial ? 1 : 0,
    seed.supportsDarkTheme ? 1 : 0,
    CAMERA_JSON,
    JSON.stringify({
      backgroundColor: '#05070D',
      supportsDarkTheme: seed.supportsDarkTheme,
      highlightCodes: []
    }),
    seed.sortOrder,
    now,
    now
  )
  return id
}

function ensureScenePlaces(db: DatabaseHandle, sceneId: string, placeIds: readonly string[]): void {
  const insert = db.prepare(
    `INSERT OR IGNORE INTO scene_places (id, scene_id, place_id, label, clickable, sort_order)
     VALUES (?, ?, ?, NULL, 1, ?)`
  )
  placeIds.forEach((placeId, index) => {
    insert.run(randomUUID(), sceneId, placeId, index)
  })
}

function ensurePlaylist(db: DatabaseHandle, realmId: string, realmName: string): string {
  const existing = db
    .prepare('SELECT id FROM playlists WHERE realm_id = ? ORDER BY created_at LIMIT 1')
    .get(realmId) as { id: string } | undefined
  if (existing) return existing.id

  const id = randomUUID()
  const now = new Date().toISOString()
  db.prepare(
    `INSERT INTO playlists (id, realm_id, name, loop_mode, created_at, updated_at)
     VALUES (?, ?, ?, 'sequential', ?, ?)`
  ).run(id, realmId, `${realmName}默认歌单`, now, now)
  db.prepare('UPDATE realms SET default_playlist_id = ?, updated_at = ? WHERE id = ?').run(
    id,
    now,
    realmId
  )
  return id
}

export function seedInitialData(db: DatabaseHandle): void {
  db.transaction(() => {
    for (const seed of REALM_SEEDS) {
      ensureRealm(db, seed)
    }

    const realRealmId = realmIdByCode(db, REALM_CODES.real)
    const darkRealmId = realmIdByCode(db, REALM_CODES.dark)
    const fourDRealmId = realmIdByCode(db, REALM_CODES.fourD)
    db.prepare('UPDATE realms SET base_realm_id = ? WHERE id = ?').run(realRealmId, darkRealmId)

    const placeIds = new Map<string, string>()
    for (const seed of REAL_PLACES) {
      const parentId = seed.parentCode ? (placeIds.get(seed.parentCode) ?? null) : null
      placeIds.set(seed.code, ensurePlace(db, realRealmId, seed, parentId))
    }

    const fourDRootId = ensurePlace(
      db,
      fourDRealmId,
      {
        code: PLACE_CODES.fourDUniverse,
        name: '四维平行宇宙',
        placeType: 'universe',
        sortOrder: 0
      },
      null
    )
    placeIds.set(PLACE_CODES.fourDUniverse, fourDRootId)
    for (const [index, planet] of FOUR_D_PLACEHOLDER_PLANETS.entries()) {
      const planetId = ensurePlace(
        db,
        fourDRealmId,
        {
          code: planet.code,
          name: planet.name,
          placeType: 'planet',
          allowCharacterCreation: true,
          sortOrder: 10 + index * 10
        },
        fourDRootId
      )
      placeIds.set(planet.code, planetId)
    }

    for (const preset of STATUS_PRESETS) {
      const existing = db.prepare('SELECT id FROM statuses WHERE key = ?').get(preset.key) as
        { id: string } | undefined
      if (existing) continue
      const now = new Date().toISOString()
      db.prepare(
        `INSERT INTO statuses (id, key, label, icon_key, color, sort_order, enabled, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`
      ).run(
        randomUUID(),
        preset.key,
        preset.label,
        preset.iconKey,
        preset.color,
        STATUS_PRESETS.indexOf(preset),
        now,
        now
      )
    }

    for (const seed of SCENE_SEEDS) {
      const rootPlaceId = seed.rootPlaceCode ? (placeIds.get(seed.rootPlaceCode) ?? null) : null
      const sceneId = ensureScene(db, seed, rootPlaceId)

      if (
        seed.code === SCENE_CODES.realSolarSystem3D ||
        seed.code === SCENE_CODES.realSolarSystem2D
      ) {
        const solarPlaces = [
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
        ]
          .map((code) => placeIds.get(code))
          .filter((id): id is string => Boolean(id))
        ensureScenePlaces(db, sceneId, solarPlaces)
      } else if (
        seed.code === SCENE_CODES.fourDOverview3D ||
        seed.code === SCENE_CODES.fourDOverview2D
      ) {
        const planetIds = FOUR_D_PLACEHOLDER_PLANETS.map((planet) => {
          const row = db
            .prepare('SELECT id FROM places WHERE realm_id = ? AND code = ?')
            .get(fourDRealmId, planet.code) as { id: string } | undefined
          return row?.id
        }).filter((id): id is string => Boolean(id))
        ensureScenePlaces(db, sceneId, [fourDRootId, ...planetIds])
      }
    }

    const playlists = new Map<string, string>()
    for (const seed of REALM_SEEDS) {
      const realmId = realmIdByCode(db, seed.code)
      playlists.set(seed.code, ensurePlaylist(db, realmId, seed.name))
    }

    const now = new Date().toISOString()
    db.prepare(
      `INSERT OR IGNORE INTO app_settings (
         id, ui_brightness, scene_brightness, music_volume, current_playlist_id,
         current_track_id, created_at, updated_at
       ) VALUES ('singleton', 70, 70, 60, ?, NULL, ?, ?)`
    ).run(playlists.get(REALM_CODES.real) ?? null, now, now)

    db.prepare(
      `INSERT OR IGNORE INTO user_profile (
         id, display_name, signature, bio, avatar_media_id, created_at, updated_at
       ) VALUES ('singleton', '旅人', '', '', NULL, ?, ?)`
    ).run(now, now)

    db.prepare('INSERT OR IGNORE INTO app_meta (key, value) VALUES (?, ?)').run('seeded_at', now)
  })()
}
