import {
  attachArtworkMediaInputSchema,
  attachTimelineMediaInputSchema,
  createArtistInputSchema,
  createArtworkInputSchema,
  createCharacterInputSchema,
  createQuoteInputSchema,
  createStoryDocumentInputSchema,
  createTimelineEventInputSchema,
  detachArtworkMediaInputSchema,
  detachTimelineMediaInputSchema,
  reorderInputSchema,
  updateArtistInputSchema,
  updateArtworkInputSchema,
  updateCharacterInputSchema,
  updateQuoteInputSchema,
  updateStoryDocumentInputSchema,
  updateTimelineEventInputSchema
} from '@shared/contracts'
import type {
  AppSettings,
  Artist,
  Artwork,
  ArtworkCharacter,
  ArtworkMedia,
  AttachArtworkMediaInput,
  AttachTimelineMediaInput,
  Character,
  CharacterDetail,
  CharacterPlacement,
  CharacterSummary,
  CreateArtistInput,
  CreateArtworkInput,
  CreateCharacterInput,
  CreateQuoteInput,
  CreateStoryDocumentInput,
  CreateTimelineEventInput,
  DetachArtworkMediaInput,
  DetachTimelineMediaInput,
  Quote,
  Realm,
  Scene,
  SetPlacementInput,
  Status,
  StoryDocument,
  TimelineEvent,
  TimelineEventMedia,
  UpdateArtistInput,
  UpdateArtworkInput,
  UpdateCharacterInput,
  UpdateQuoteInput,
  UpdateStoryDocumentInput,
  UpdateTimelineEventInput,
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
const timelineMediaRecords: TimelineEventMedia[] = []
const artworkMediaRecords: ArtworkMedia[] = []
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

function activeCharacters(): Character[] {
  return characterRecords.filter((character) => !character.deletedAt)
}

function activePlacements(): CharacterPlacement[] {
  const activeIds = new Set(activeCharacters().map((character) => character.id))
  return placementRecords.filter((placement) => activeIds.has(placement.characterId))
}

function currentSnapshot(): ArchiveSnapshot {
  return {
    realms: realmRecords,
    places: placeRecords,
    scenes: sceneRecords,
    statuses: statusRecords,
    characters: activeCharacters(),
    placements: activePlacements(),
    quotes: quoteRecords,
    stories: storyRecords,
    timelineEvents: timelineRecords,
    timelineMedia: timelineMediaRecords,
    artists: artistRecords,
    artworks: artworkRecords,
    artworkCharacters: artworkCharacterRecords,
    artworkMedia: artworkMediaRecords,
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
    characters: activeCharacters().map((character) => ({ ...character })),
    placements: activePlacements().map((placement) => ({ ...placement })),
    quotes: quoteRecords.map((quote) => ({ ...quote })),
    stories: storyRecords.map((story) => ({ ...story })),
    timelineEvents: timelineRecords.map((event) => ({ ...event })),
    timelineMedia: timelineMediaRecords.map((media) => ({ ...media })),
    artists: artistRecords.map((artist) => ({ ...artist })),
    artworks: artworkRecords.map((artwork) => ({ ...artwork })),
    artworkCharacters: artworkCharacterRecords.map((link) => ({ ...link })),
    artworkMedia: artworkMediaRecords.map((media) => ({ ...media })),
    settings: { profile: { ...profileRecord }, settings: { ...settingsRecord } }
  }
}

function clampPercent(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)))
}

function buildCharacterDetail(characterId: string): CharacterDetail | null {
  const character = characterRecords.find((item) => item.id === characterId && !item.deletedAt)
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

function nextSort<T>(items: readonly T[], getOrder: (item: T) => number): number {
  return items.reduce((max, item) => Math.max(max, getOrder(item)), -1) + 1
}

function reorderRecords<T>(
  records: T[],
  orderedIds: string[],
  isEligible: (record: T) => boolean,
  getId: (record: T) => string,
  orderKey: 'sortOrder' | 'sortIndex'
): void {
  const eligible = records.filter(isEligible)
  const existing = new Set(eligible.map(getId))
  if (new Set(orderedIds).size !== orderedIds.length) {
    throw new Error('排序列表不能包含重复项。')
  }
  for (const id of orderedIds) {
    if (!existing.has(id)) throw new Error('只能重排同一角色下的条目。')
  }
  const ordered = new Set(orderedIds)
  const finalOrder = [...orderedIds, ...eligible.map(getId).filter((id) => !ordered.has(id))]
  for (const record of records) {
    const target = finalOrder.indexOf(getId(record))
    if (target >= 0) {
      if (orderKey === 'sortOrder') {
        ;(record as unknown as { sortOrder: number }).sortOrder = target
      } else {
        ;(record as unknown as { sortIndex: number }).sortIndex = target
      }
    }
  }
}

function findActiveArtwork(artworkId: string): Artwork {
  const artwork = artworkRecords.find((item) => item.id === artworkId && !item.deletedAt)
  if (!artwork) throw new Error('没有找到对应的稿件。')
  return artwork
}

function findActiveTimelineEvent(eventId: string): TimelineEvent {
  const event = timelineRecords.find((item) => item.id === eventId && !item.deletedAt)
  if (!event) throw new Error('没有找到对应的生命线事件。')
  return event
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

  async deleteCharacter(characterId: string): Promise<void> {
    const character = characterRecords.find((item) => item.id === characterId && !item.deletedAt)
    if (!character) throw new Error('没有找到对应的角色。')
    const timestamp = nowIso()
    character.deletedAt = timestamp
    character.updatedAt = timestamp
    for (const placement of placementRecords) {
      if (placement.characterId === characterId && placement.endedAt === null) {
        placement.endedAt = timestamp
      }
    }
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
  },

  async createStory(input: CreateStoryDocumentInput): Promise<StoryDocument> {
    const parsed = createStoryDocumentInputSchema.parse(input)
    const timestamp = nowIso()
    const sortOrder =
      parsed.sortOrder ??
      nextSort(
        storyRecords.filter(
          (story) => story.characterId === parsed.characterId && !story.deletedAt
        ),
        (story) => story.sortOrder
      )
    const story: StoryDocument = {
      id: createId(),
      characterId: parsed.characterId,
      title: parsed.title,
      stageLabel: parsed.stageLabel ?? null,
      contentJson: parsed.contentJson,
      sortOrder,
      createdAt: timestamp,
      updatedAt: timestamp,
      deletedAt: null
    }
    storyRecords.push(story)
    return { ...story }
  },

  async updateStory(input: UpdateStoryDocumentInput): Promise<StoryDocument> {
    const parsed = updateStoryDocumentInputSchema.parse(input)
    const story = storyRecords.find((item) => item.id === parsed.documentId && !item.deletedAt)
    if (!story) throw new Error('没有找到对应的故事文档。')
    Object.assign(story, parsed.patch, { updatedAt: nowIso() })
    return { ...story }
  },

  async reorderStories(characterId: string, orderedIds: string[]): Promise<StoryDocument[]> {
    reorderInputSchema.parse({ characterId, orderedIds })
    reorderRecords(
      storyRecords,
      orderedIds,
      (story) => story.characterId === characterId && !story.deletedAt,
      (story) => story.id,
      'sortOrder'
    )
    return storyRecords
      .filter((story) => story.characterId === characterId && !story.deletedAt)
      .sort((left, right) => left.sortOrder - right.sortOrder)
      .map((story) => ({ ...story }))
  },

  async deleteStory(documentId: string): Promise<void> {
    const story = storyRecords.find((item) => item.id === documentId && !item.deletedAt)
    if (!story) throw new Error('没有找到对应的故事文档。')
    story.deletedAt = nowIso()
    story.updatedAt = story.deletedAt
  },

  async createTimelineEvent(input: CreateTimelineEventInput): Promise<TimelineEvent> {
    const parsed = createTimelineEventInputSchema.parse(input)
    const timestamp = nowIso()
    const sortIndex =
      parsed.sortIndex ??
      nextSort(
        timelineRecords.filter(
          (event) => event.characterId === parsed.characterId && !event.deletedAt
        ),
        (event) => event.sortIndex
      )
    const event: TimelineEvent = {
      id: createId(),
      characterId: parsed.characterId,
      title: parsed.title,
      description: parsed.description,
      timeDisplay: parsed.timeDisplay,
      timeKind: parsed.timeKind,
      sortIndex,
      placeId: parsed.placeId ?? null,
      storyDocumentId: parsed.storyDocumentId ?? null,
      createdAt: timestamp,
      updatedAt: timestamp,
      deletedAt: null
    }
    timelineRecords.push(event)
    return { ...event }
  },

  async updateTimelineEvent(input: UpdateTimelineEventInput): Promise<TimelineEvent> {
    const parsed = updateTimelineEventInputSchema.parse(input)
    const event = findActiveTimelineEvent(parsed.eventId)
    Object.assign(event, parsed.patch, { updatedAt: nowIso() })
    return { ...event }
  },

  async reorderTimelineEvents(characterId: string, orderedIds: string[]): Promise<TimelineEvent[]> {
    reorderInputSchema.parse({ characterId, orderedIds })
    reorderRecords(
      timelineRecords,
      orderedIds,
      (event) => event.characterId === characterId && !event.deletedAt,
      (event) => event.id,
      'sortIndex'
    )
    return timelineRecords
      .filter((event) => event.characterId === characterId && !event.deletedAt)
      .sort((left, right) => left.sortIndex - right.sortIndex)
      .map((event) => ({ ...event }))
  },

  async deleteTimelineEvent(eventId: string): Promise<void> {
    const event = findActiveTimelineEvent(eventId)
    event.deletedAt = nowIso()
    event.updatedAt = event.deletedAt
  },

  async attachTimelineMedia(input: AttachTimelineMediaInput): Promise<TimelineEventMedia> {
    const parsed = attachTimelineMediaInputSchema.parse(input)
    findActiveTimelineEvent(parsed.eventId)
    const existing = timelineMediaRecords.find(
      (media) => media.eventId === parsed.eventId && media.mediaId === parsed.mediaId
    )
    if (existing) {
      existing.caption = parsed.caption ?? null
      existing.sortOrder = parsed.sortOrder
      return { ...existing }
    }
    const record: TimelineEventMedia = {
      eventId: parsed.eventId,
      mediaId: parsed.mediaId,
      caption: parsed.caption ?? null,
      sortOrder: parsed.sortOrder
    }
    timelineMediaRecords.push(record)
    return { ...record }
  },

  async detachTimelineMedia(input: DetachTimelineMediaInput): Promise<void> {
    const parsed = detachTimelineMediaInputSchema.parse(input)
    const index = timelineMediaRecords.findIndex(
      (media) => media.eventId === parsed.eventId && media.mediaId === parsed.mediaId
    )
    if (index < 0) throw new Error('没有找到对应的媒体关联。')
    timelineMediaRecords.splice(index, 1)
  },

  async createArtwork(input: CreateArtworkInput): Promise<Artwork> {
    const parsed = createArtworkInputSchema.parse(input)
    const timestamp = nowIso()
    const artwork: Artwork = {
      id: createId(),
      title: parsed.title,
      artistId: parsed.artistId ?? null,
      dateDisplay: parsed.dateDisplay,
      priceMinor: parsed.priceMinor ?? null,
      currencyCode: parsed.currencyCode ?? null,
      licenseText: parsed.licenseText ?? null,
      commissionStatus: parsed.commissionStatus ?? null,
      notes: parsed.notes ?? null,
      createdAt: timestamp,
      updatedAt: timestamp,
      deletedAt: null
    }
    artworkRecords.push(artwork)
    for (const characterId of [...new Set(parsed.characterIds)]) {
      artworkCharacterRecords.push({ artworkId: artwork.id, characterId })
    }
    ;[...new Set(parsed.mediaIds)].forEach((mediaId, index) => {
      artworkMediaRecords.push({
        artworkId: artwork.id,
        mediaId,
        role: 'attachment',
        sortOrder: index
      })
    })
    return { ...artwork }
  },

  async updateArtwork(input: UpdateArtworkInput): Promise<Artwork> {
    const parsed = updateArtworkInputSchema.parse(input)
    const artwork = findActiveArtwork(parsed.artworkId)
    Object.assign(artwork, parsed.patch, { updatedAt: nowIso() })
    return { ...artwork }
  },

  async deleteArtwork(artworkId: string): Promise<void> {
    const artwork = findActiveArtwork(artworkId)
    artwork.deletedAt = nowIso()
    artwork.updatedAt = artwork.deletedAt
  },

  async attachArtworkMedia(input: AttachArtworkMediaInput): Promise<ArtworkMedia> {
    const parsed = attachArtworkMediaInputSchema.parse(input)
    findActiveArtwork(parsed.artworkId)
    const role = parsed.role ?? 'attachment'
    const existing = artworkMediaRecords.find(
      (media) => media.artworkId === parsed.artworkId && media.mediaId === parsed.mediaId
    )
    if (existing) {
      existing.role = role
      existing.sortOrder = parsed.sortOrder
      return { ...existing }
    }
    const record: ArtworkMedia = {
      artworkId: parsed.artworkId,
      mediaId: parsed.mediaId,
      role,
      sortOrder: parsed.sortOrder
    }
    artworkMediaRecords.push(record)
    return { ...record }
  },

  async detachArtworkMedia(input: DetachArtworkMediaInput): Promise<void> {
    const parsed = detachArtworkMediaInputSchema.parse(input)
    const index = artworkMediaRecords.findIndex(
      (media) => media.artworkId === parsed.artworkId && media.mediaId === parsed.mediaId
    )
    if (index < 0) throw new Error('没有找到对应的媒体关联。')
    artworkMediaRecords.splice(index, 1)
  },

  async createArtist(input: CreateArtistInput): Promise<Artist> {
    const parsed = createArtistInputSchema.parse(input)
    const timestamp = nowIso()
    const artist: Artist = {
      id: createId(),
      name: parsed.name,
      contact: parsed.contact ?? null,
      notes: parsed.notes ?? null,
      createdAt: timestamp,
      updatedAt: timestamp
    }
    artistRecords.push(artist)
    return { ...artist }
  },

  async updateArtist(input: UpdateArtistInput): Promise<Artist> {
    const parsed = updateArtistInputSchema.parse(input)
    const artist = artistRecords.find((item) => item.id === parsed.artistId)
    if (!artist) throw new Error('没有找到对应的画师。')
    Object.assign(artist, parsed.patch, { updatedAt: nowIso() })
    return { ...artist }
  },

  async createQuote(input: CreateQuoteInput): Promise<Quote> {
    const parsed = createQuoteInputSchema.parse(input)
    const sortOrder =
      parsed.sortOrder ??
      nextSort(
        quoteRecords.filter((quote) => quote.characterId === parsed.characterId),
        (quote) => quote.sortOrder
      )
    const quote: Quote = {
      id: createId(),
      characterId: parsed.characterId,
      content: parsed.content,
      sortOrder
    }
    quoteRecords.push(quote)
    return { ...quote }
  },

  async updateQuote(input: UpdateQuoteInput): Promise<Quote> {
    const parsed = updateQuoteInputSchema.parse(input)
    const quote = quoteRecords.find((item) => item.id === parsed.quoteId)
    if (!quote) throw new Error('没有找到对应的心灵话语。')
    Object.assign(quote, parsed.patch)
    return { ...quote }
  },

  async deleteQuote(quoteId: string): Promise<void> {
    const index = quoteRecords.findIndex((item) => item.id === quoteId)
    if (index < 0) throw new Error('没有找到对应的心灵话语。')
    quoteRecords.splice(index, 1)
  },

  async reorderQuotes(characterId: string, orderedIds: string[]): Promise<Quote[]> {
    reorderInputSchema.parse({ characterId, orderedIds })
    reorderRecords(
      quoteRecords,
      orderedIds,
      (quote) => quote.characterId === characterId,
      (quote) => quote.id,
      'sortOrder'
    )
    return quoteRecords
      .filter((quote) => quote.characterId === characterId)
      .sort((left, right) => left.sortOrder - right.sortOrder)
      .map((quote) => ({ ...quote }))
  }
}
