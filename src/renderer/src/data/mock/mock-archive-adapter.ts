import { createCharacterInputSchema, updateCharacterInputSchema } from '@shared/contracts'
import type {
  AppSettings,
  Artist,
  Artwork,
  ArtworkCharacter,
  Character,
  CharacterDetail,
  CharacterPlacement,
  CharacterSummary,
  CreateCharacterInput,
  Quote,
  Realm,
  Scene,
  SetPlacementInput,
  Status,
  StoryDocument,
  TimelineEvent,
  UpdateCharacterInput,
  UserProfile
} from '@shared/contracts'
import { checkPlaceCapacity, countActivePlacementsAt } from '@shared/domain'
import type { ArchiveAdapter, ArchiveSnapshot, ProfilePatch, SettingsPatch } from '../archive-types'
import { buildCharacterSummary } from '../archive-view'
import {
  MOCK_ARTISTS,
  MOCK_ARTWORK_CHARACTERS,
  MOCK_ARTWORKS,
  MOCK_CHARACTERS,
  MOCK_PLACEMENTS,
  MOCK_PLACES,
  MOCK_QUOTES,
  MOCK_REALMS,
  MOCK_SCENES,
  MOCK_SETTINGS_SNAPSHOT,
  MOCK_STATUSES,
  MOCK_STORIES,
  MOCK_TIMELINE_EVENTS
} from './mock-data'

const realmRecords: Realm[] = MOCK_REALMS.map((realm) => ({ ...realm }))
const placeRecords = MOCK_PLACES.map((place) => ({ ...place }))
const sceneRecords: Scene[] = MOCK_SCENES.map((scene) => ({ ...scene }))
const statusRecords: Status[] = MOCK_STATUSES.map((status) => ({ ...status }))
const characterRecords: Character[] = MOCK_CHARACTERS.map((character) => ({ ...character }))
const placementRecords: CharacterPlacement[] = MOCK_PLACEMENTS.map((placement) => ({
  ...placement
}))
const quoteRecords: Quote[] = MOCK_QUOTES.map((quote) => ({ ...quote }))
const storyRecords: StoryDocument[] = MOCK_STORIES.map((story) => ({ ...story }))
const timelineRecords: TimelineEvent[] = MOCK_TIMELINE_EVENTS.map((event) => ({ ...event }))
const artistRecords: Artist[] = MOCK_ARTISTS.map((artist) => ({ ...artist }))
const artworkRecords: Artwork[] = MOCK_ARTWORKS.map((artwork) => ({ ...artwork }))
const artworkCharacterRecords: ArtworkCharacter[] = MOCK_ARTWORK_CHARACTERS.map((link) => ({
  ...link
}))
const profileRecord: UserProfile = { ...MOCK_SETTINGS_SNAPSHOT.profile }
const settingsRecord: AppSettings = { ...MOCK_SETTINGS_SNAPSHOT.settings }

function createId(): string {
  const cryptoApi = globalThis.crypto
  if (cryptoApi && typeof cryptoApi.randomUUID === 'function') return cryptoApi.randomUUID()
  return `mock-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

function nowIso(): string {
  return new Date().toISOString()
}

function currentSnapshot(): ArchiveSnapshot {
  return {
    realms: realmRecords,
    places: placeRecords,
    scenes: sceneRecords,
    statuses: statusRecords,
    characters: characterRecords,
    placements: placementRecords,
    quotes: quoteRecords,
    stories: storyRecords,
    timelineEvents: timelineRecords,
    artists: artistRecords,
    artworks: artworkRecords,
    artworkCharacters: artworkCharacterRecords,
    settings: { profile: profileRecord, settings: settingsRecord }
  }
}

function cloneSnapshot(): ArchiveSnapshot {
  return {
    realms: realmRecords.map((realm) => ({ ...realm })),
    places: placeRecords.map((place) => ({ ...place })),
    scenes: sceneRecords.map((scene) => ({
      ...scene,
      cameraConfig: { ...scene.cameraConfig },
      visualConfig: { ...scene.visualConfig }
    })),
    statuses: statusRecords.map((status) => ({ ...status })),
    characters: characterRecords.map((character) => ({ ...character })),
    placements: placementRecords.map((placement) => ({ ...placement })),
    quotes: quoteRecords.map((quote) => ({ ...quote })),
    stories: storyRecords.map((story) => ({ ...story })),
    timelineEvents: timelineRecords.map((event) => ({ ...event })),
    artists: artistRecords.map((artist) => ({ ...artist })),
    artworks: artworkRecords.map((artwork) => ({ ...artwork })),
    artworkCharacters: artworkCharacterRecords.map((link) => ({ ...link })),
    settings: { profile: { ...profileRecord }, settings: { ...settingsRecord } }
  }
}

function clampPercent(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)))
}

function buildCharacterDetail(characterId: string): CharacterDetail | null {
  const character = characterRecords.find((item) => item.id === characterId)
  if (!character) return null

  return {
    character: { ...character },
    placement:
      placementRecords.find((item) => item.characterId === characterId && item.endedAt === null) ??
      null,
    status: statusRecords.find((item) => item.id === character.currentStatusId) ?? null,
    quotes: quoteRecords
      .filter((quote) => quote.characterId === characterId)
      .sort((left, right) => left.sortOrder - right.sortOrder)
      .map((quote) => ({ ...quote }))
  }
}

/**
 * Wave 1 的 mock 数据源：内存态、不落盘、不使用 localStorage。
 * 行为与冻结契约一致（创建前走 createCharacterInputSchema 与地点容量规则），
 * 便于 A1 的 IPC adapter 原位替换。
 */
export const mockArchiveAdapter: ArchiveAdapter = {
  async loadSnapshot() {
    return cloneSnapshot()
  },

  async createCharacter(input: CreateCharacterInput): Promise<CharacterSummary> {
    const parsed = createCharacterInputSchema.parse(input)
    const realm = realmRecords.find((item) => item.id === parsed.realmId)
    if (!realm) throw new Error('未找到目标宇宙层，无法创建角色。')

    const place = placeRecords.find((item) => item.id === parsed.placeId)
    if (!place) throw new Error('未找到目标地点，无法创建角色。')
    if (!place.allowCharacterCreation) throw new Error('这个地点不允许创建角色。')

    const activeCount = countActivePlacementsAt(placementRecords, parsed.realmId, parsed.placeId)
    const capacity = checkPlaceCapacity(place.code, place.maxActiveCharacters, activeCount)
    if (!capacity.ok) {
      throw new Error(capacity.issues[0]?.message ?? '这个地点已经达到角色数量上限。')
    }

    const statusId =
      parsed.statusId ?? statusRecords.find((status) => status.key === 'wandering')?.id
    if (!statusId || !statusRecords.some((status) => status.id === statusId)) {
      throw new Error('状态数据缺失，暂时无法创建角色。')
    }

    const timestamp = nowIso()
    const coordinate = parsed.coordinate
    const character: Character = {
      id: createId(),
      name: parsed.name,
      species: parsed.species ?? '',
      avatarMediaId: parsed.avatarMediaId ?? null,
      ageNumber: parsed.ageNumber ?? null,
      birthdayText: parsed.birthdayText ?? null,
      message: parsed.message ?? null,
      currentStatusId: statusId,
      homeRealmId: parsed.realmId,
      movementScope: parsed.movementScope,
      canonState: parsed.canonState,
      createdAt: timestamp,
      updatedAt: timestamp,
      deletedAt: null
    }

    const placement: CharacterPlacement = {
      id: createId(),
      characterId: character.id,
      realmId: parsed.realmId,
      placeId: parsed.placeId,
      coordinateKind: coordinate.kind,
      latitude: coordinate.kind === 'surface_latlon' ? coordinate.latitude : null,
      longitude: coordinate.kind === 'surface_latlon' ? coordinate.longitude : null,
      altitudeKm: coordinate.kind === 'surface_latlon' ? (coordinate.altitudeKm ?? null) : null,
      sceneId:
        coordinate.kind === 'space_xyz'
          ? coordinate.sceneId
          : coordinate.kind === 'anchor'
            ? (coordinate.sceneId ?? null)
            : null,
      positionX: coordinate.kind === 'space_xyz' ? coordinate.x : null,
      positionY: coordinate.kind === 'space_xyz' ? coordinate.y : null,
      positionZ: coordinate.kind === 'space_xyz' ? coordinate.z : null,
      createdAt: timestamp,
      endedAt: null
    }

    characterRecords.push(character)
    placementRecords.push(placement)

    return buildCharacterSummary(currentSnapshot(), character)
  },

  async updateCharacter(input: UpdateCharacterInput): Promise<CharacterDetail> {
    const parsed = updateCharacterInputSchema.parse(input)
    const character = characterRecords.find(
      (item) => item.id === parsed.characterId && !item.deletedAt
    )
    if (!character) throw new Error('未找到该角色，无法保存。')

    const { patch } = parsed
    if (patch.statusId !== undefined) {
      const status = statusRecords.find((item) => item.id === patch.statusId)
      if (!status) throw new Error('状态不存在，无法保存。')
      character.currentStatusId = status.id
    }
    if (patch.name !== undefined) character.name = patch.name
    if (patch.species !== undefined) character.species = patch.species
    if (patch.avatarMediaId !== undefined) character.avatarMediaId = patch.avatarMediaId
    if (patch.ageNumber !== undefined) character.ageNumber = patch.ageNumber
    if (patch.birthdayText !== undefined) character.birthdayText = patch.birthdayText
    if (patch.message !== undefined) character.message = patch.message
    if (patch.canonState !== undefined) character.canonState = patch.canonState
    character.updatedAt = nowIso()

    const detail = buildCharacterDetail(character.id)
    if (!detail) throw new Error('保存后无法读取角色资料。')
    return detail
  },

  async getCharacterDetail(characterId: string): Promise<CharacterDetail | null> {
    return buildCharacterDetail(characterId)
  },

  async setPlacement(input: SetPlacementInput): Promise<CharacterDetail> {
    const realm = realmRecords.find((item) => item.id === input.realmId)
    if (!realm) throw new Error('未找到目标宇宙层，无法移动角色。')

    const place = placeRecords.find((item) => item.id === input.placeId)
    if (!place) throw new Error('未找到目标地点，无法移动角色。')
    if (!place.allowCharacterCreation) throw new Error('这个地点不允许放置角色。')

    const active = placementRecords.find(
      (item) => item.characterId === input.characterId && item.endedAt === null
    )
    const timestamp = nowIso()
    if (active) active.endedAt = timestamp

    const coordinate = input.coordinate
    placementRecords.push({
      id: createId(),
      characterId: input.characterId,
      realmId: input.realmId,
      placeId: input.placeId,
      coordinateKind: coordinate.kind,
      latitude: coordinate.kind === 'surface_latlon' ? coordinate.latitude : null,
      longitude: coordinate.kind === 'surface_latlon' ? coordinate.longitude : null,
      altitudeKm: coordinate.kind === 'surface_latlon' ? (coordinate.altitudeKm ?? null) : null,
      sceneId:
        coordinate.kind === 'space_xyz'
          ? coordinate.sceneId
          : coordinate.kind === 'anchor'
            ? (coordinate.sceneId ?? null)
            : null,
      positionX: coordinate.kind === 'space_xyz' ? coordinate.x : null,
      positionY: coordinate.kind === 'space_xyz' ? coordinate.y : null,
      positionZ: coordinate.kind === 'space_xyz' ? coordinate.z : null,
      createdAt: timestamp,
      endedAt: null
    })

    const detail = buildCharacterDetail(input.characterId)
    if (!detail) throw new Error('移动后无法读取角色资料。')
    return detail
  },

  async updateProfile(patch: ProfilePatch): Promise<UserProfile> {
    Object.assign(profileRecord, patch, { updatedAt: nowIso() })
    return { ...profileRecord }
  },

  async updateSettings(patch: SettingsPatch): Promise<AppSettings> {
    if (patch.uiBrightness !== undefined) {
      settingsRecord.uiBrightness = clampPercent(patch.uiBrightness)
    }
    if (patch.sceneBrightness !== undefined) {
      settingsRecord.sceneBrightness = clampPercent(patch.sceneBrightness)
    }
    if (patch.musicVolume !== undefined) {
      settingsRecord.musicVolume = clampPercent(patch.musicVolume)
    }
    if (patch.currentPlaylistId !== undefined) {
      settingsRecord.currentPlaylistId = patch.currentPlaylistId
    }
    if (patch.currentTrackId !== undefined) {
      settingsRecord.currentTrackId = patch.currentTrackId
    }
    settingsRecord.updatedAt = nowIso()
    return { ...settingsRecord }
  }
}
