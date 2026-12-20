import type {
  AppSettings,
  Artist,
  Artwork,
  ArtworkMedia,
  AttachArtworkMediaInput,
  AttachTimelineMediaInput,
  CharacterDetail,
  CharacterSummary,
  CreateArtistInput,
  CreateArtworkInput,
  CreateCharacterInput,
  CreateQuoteInput,
  CreateStoryDocumentInput,
  CreateTimelineEventInput,
  DetachArtworkMediaInput,
  DetachTimelineMediaInput,
  Place,
  PlaceNode,
  Quote,
  SetPlacementInput,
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
import { ERROR_CODES } from '@shared/contracts'
import type { ArchiveAdapter, ArchiveSnapshot, ProfilePatch, SettingsPatch } from '../archive-types'
import { ArchiveError, requireFurstarApi, unwrapResult } from './furstar-client'

/** PlaceNode 树递归展平；暗宇宙复用现实地点，按 id 去重。 */
function flattenPlaceTree(nodes: readonly PlaceNode[]): Place[] {
  const out: Place[] = []

  const visit = (node: PlaceNode): void => {
    const { children, ...place } = node
    out.push(place)
    children.forEach(visit)
  }

  nodes.forEach(visit)
  return out
}

function dedupeById<T extends { id: string }>(items: readonly T[]): T[] {
  const seen = new Set<string>()
  return items.filter((item) => {
    if (seen.has(item.id)) return false
    seen.add(item.id)
    return true
  })
}

function dedupeByKey<T>(items: readonly T[], getKey: (item: T) => string): T[] {
  const seen = new Set<string>()
  return items.filter((item) => {
    const key = getKey(item)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

function summaryFromDetail(detail: CharacterDetail, place: Place | null): CharacterSummary {
  return {
    id: detail.character.id,
    name: detail.character.name,
    species: detail.character.species,
    avatarMediaId: detail.character.avatarMediaId,
    statusId: detail.character.currentStatusId,
    statusLabel: detail.status?.label ?? '未设定',
    statusColor: detail.status?.color ?? '#9BA3B4',
    realmId: detail.placement?.realmId ?? detail.character.homeRealmId,
    placeId: detail.placement?.placeId ?? '',
    placeName: place?.name ?? '未定位',
    canonState: detail.character.canonState
  }
}

/**
 * 真实资料库 adapter（Wave 4B）。
 *
 * 组合冻结的 window.furstar IPC 通道；所有内容均来自真实资料库，
 * 某个角色没有故事、生命线、稿件或心灵话语时返回空数组，界面显示空状态，不混入 mock 数据。
 */
export const ipcArchiveAdapter: ArchiveAdapter = {
  async loadSnapshot(): Promise<ArchiveSnapshot> {
    const api = requireFurstarApi()

    const [realms, scenes, statuses, settings, artists, allArtworks] = await Promise.all([
      api.realm.list().then(unwrapResult),
      api.scene.list().then(unwrapResult),
      api.status.list().then(unwrapResult),
      api.settings.get().then(unwrapResult),
      api.artist.list().then(unwrapResult),
      api.artwork.list({ includeDeleted: false }).then(unwrapResult)
    ])

    const placeTrees = await Promise.all(
      realms.map((realm) => api.place.tree({ realmId: realm.id }).then(unwrapResult))
    )
    const places = dedupeById(placeTrees.flatMap(flattenPlaceTree))

    const summaries = await api.character.list({ includeDeleted: false }).then(unwrapResult)
    const details = await Promise.all(
      summaries.map((summary) => api.character.get({ characterId: summary.id }).then(unwrapResult))
    )

    const resolved = details.filter((detail): detail is CharacterDetail => detail !== null)

    const perCharacter = await Promise.all(
      resolved.map(async (detail) => {
        const characterId = detail.character.id
        const [stories, timeline, quotes, characterArtworks] = await Promise.all([
          api.story.listByCharacter({ characterId }).then(unwrapResult),
          api.timeline.listByCharacter({ characterId }).then(unwrapResult),
          api.quote.listByCharacter({ characterId }).then(unwrapResult),
          api.artwork.listByCharacter({ characterId }).then(unwrapResult)
        ])
        return { characterId, stories, timeline, quotes, characterArtworks }
      })
    )

    const stories = perCharacter.flatMap((entry) => entry.stories)
    const timelineEvents = perCharacter.flatMap((entry) => entry.timeline)
    const quotes = perCharacter.flatMap((entry) => entry.quotes)

    const artworkCharacters = dedupeByKey(
      perCharacter.flatMap((entry) =>
        entry.characterArtworks.map((artwork) => ({
          artworkId: artwork.id,
          characterId: entry.characterId
        }))
      ),
      (link) => `${link.artworkId}:${link.characterId}`
    )

    const artworks = dedupeById([
      ...allArtworks,
      ...perCharacter.flatMap((entry) => entry.characterArtworks)
    ]).filter((artwork) => !artwork.deletedAt)

    const [timelineMedia, artworkMedia] = await Promise.all([
      Promise.all(
        timelineEvents.map((event) =>
          api.timeline.listMedia({ eventId: event.id }).then(unwrapResult)
        )
      ).then((groups) => groups.flat()),
      Promise.all(
        artworks.map((artwork) =>
          api.artwork.listMedia({ artworkId: artwork.id }).then(unwrapResult)
        )
      ).then((groups) => groups.flat())
    ])

    return {
      realms,
      places,
      scenes,
      statuses,
      characters: resolved.map((detail) => detail.character),
      placements: resolved
        .map((detail) => detail.placement)
        .filter((placement) => placement !== null),
      quotes,
      stories,
      timelineEvents,
      timelineMedia,
      artists,
      artworks,
      artworkCharacters,
      artworkMedia,
      settings
    }
  },

  async createCharacter(input: CreateCharacterInput): Promise<CharacterSummary> {
    const api = requireFurstarApi()
    const detail = unwrapResult(await api.character.create(input))

    const place = detail.placement
      ? unwrapResult(await api.place.get({ placeId: detail.placement.placeId }))
      : null

    return summaryFromDetail(detail, place)
  },

  async updateCharacter(input: UpdateCharacterInput): Promise<CharacterDetail> {
    const api = requireFurstarApi()
    return unwrapResult(await api.character.update(input))
  },

  async getCharacterDetail(characterId: string): Promise<CharacterDetail | null> {
    const api = requireFurstarApi()
    return unwrapResult(await api.character.get({ characterId }))
  },

  async deleteCharacter(characterId: string): Promise<void> {
    const api = requireFurstarApi()
    unwrapResult(await api.character.softDelete({ characterId }))
  },

  async setPlacement(input: SetPlacementInput): Promise<CharacterDetail> {
    const api = requireFurstarApi()
    unwrapResult(await api.character.setPlacement(input))
    const detail = unwrapResult(await api.character.get({ characterId: input.characterId }))
    if (!detail) {
      throw new ArchiveError(ERROR_CODES.notFound, '移动后无法读取角色资料。')
    }
    return detail
  },

  async updateProfile(patch: ProfilePatch): Promise<UserProfile> {
    const api = requireFurstarApi()
    const current = unwrapResult(await api.settings.get())

    const input = {
      displayName: patch.displayName?.trim() || current.profile.displayName,
      signature: patch.signature ?? current.profile.signature,
      bio: patch.bio ?? current.profile.bio,
      avatarMediaId:
        patch.avatarMediaId !== undefined ? patch.avatarMediaId : current.profile.avatarMediaId
    }

    return unwrapResult(await api.settings.updateProfile(input))
  },

  async updateSettings(patch: SettingsPatch): Promise<AppSettings> {
    const api = requireFurstarApi()
    const current = unwrapResult(await api.settings.get())
    let latest = current.settings

    const touchesDisplay = patch.uiBrightness !== undefined || patch.sceneBrightness !== undefined
    if (touchesDisplay) {
      latest = unwrapResult(
        await api.settings.updateDisplay({
          uiBrightness: patch.uiBrightness ?? latest.uiBrightness,
          sceneBrightness: patch.sceneBrightness ?? latest.sceneBrightness
        })
      )
    }

    const touchesMusic =
      patch.musicVolume !== undefined ||
      patch.currentPlaylistId !== undefined ||
      patch.currentTrackId !== undefined
    if (touchesMusic) {
      latest = unwrapResult(
        await api.settings.updateMusic({
          musicVolume: patch.musicVolume ?? latest.musicVolume,
          currentPlaylistId:
            patch.currentPlaylistId !== undefined
              ? patch.currentPlaylistId
              : latest.currentPlaylistId,
          currentTrackId:
            patch.currentTrackId !== undefined ? patch.currentTrackId : latest.currentTrackId
        })
      )
    }

    return latest
  },

  async createStory(input: CreateStoryDocumentInput): Promise<StoryDocument> {
    const api = requireFurstarApi()
    return unwrapResult(await api.story.create(input))
  },

  async updateStory(input: UpdateStoryDocumentInput): Promise<StoryDocument> {
    const api = requireFurstarApi()
    return unwrapResult(await api.story.update(input))
  },

  async reorderStories(characterId: string, orderedIds: string[]): Promise<StoryDocument[]> {
    const api = requireFurstarApi()
    return unwrapResult(await api.story.reorder({ characterId, orderedIds }))
  },

  async deleteStory(documentId: string): Promise<void> {
    const api = requireFurstarApi()
    unwrapResult(await api.story.softDelete({ documentId }))
  },

  async createTimelineEvent(input: CreateTimelineEventInput): Promise<TimelineEvent> {
    const api = requireFurstarApi()
    return unwrapResult(await api.timeline.create(input))
  },

  async updateTimelineEvent(input: UpdateTimelineEventInput): Promise<TimelineEvent> {
    const api = requireFurstarApi()
    return unwrapResult(await api.timeline.update(input))
  },

  async reorderTimelineEvents(characterId: string, orderedIds: string[]): Promise<TimelineEvent[]> {
    const api = requireFurstarApi()
    return unwrapResult(await api.timeline.reorder({ characterId, orderedIds }))
  },

  async deleteTimelineEvent(eventId: string): Promise<void> {
    const api = requireFurstarApi()
    unwrapResult(await api.timeline.softDelete({ eventId }))
  },

  async attachTimelineMedia(input: AttachTimelineMediaInput): Promise<TimelineEventMedia> {
    const api = requireFurstarApi()
    return unwrapResult(await api.timeline.attachMedia(input))
  },

  async detachTimelineMedia(input: DetachTimelineMediaInput): Promise<void> {
    const api = requireFurstarApi()
    unwrapResult(await api.timeline.detachMedia(input))
  },

  async createArtwork(input: CreateArtworkInput): Promise<Artwork> {
    const api = requireFurstarApi()
    return unwrapResult(await api.artwork.create(input))
  },

  async updateArtwork(input: UpdateArtworkInput): Promise<Artwork> {
    const api = requireFurstarApi()
    return unwrapResult(await api.artwork.update(input))
  },

  async deleteArtwork(artworkId: string): Promise<void> {
    const api = requireFurstarApi()
    unwrapResult(await api.artwork.softDelete({ artworkId }))
  },

  async attachArtworkMedia(input: AttachArtworkMediaInput): Promise<ArtworkMedia> {
    const api = requireFurstarApi()
    return unwrapResult(await api.artwork.attachMedia(input))
  },

  async detachArtworkMedia(input: DetachArtworkMediaInput): Promise<void> {
    const api = requireFurstarApi()
    unwrapResult(await api.artwork.detachMedia(input))
  },

  async createArtist(input: CreateArtistInput): Promise<Artist> {
    const api = requireFurstarApi()
    return unwrapResult(await api.artist.create(input))
  },

  async updateArtist(input: UpdateArtistInput): Promise<Artist> {
    const api = requireFurstarApi()
    return unwrapResult(await api.artist.update(input))
  },

  async createQuote(input: CreateQuoteInput): Promise<Quote> {
    const api = requireFurstarApi()
    return unwrapResult(await api.quote.create(input))
  },

  async updateQuote(input: UpdateQuoteInput): Promise<Quote> {
    const api = requireFurstarApi()
    return unwrapResult(await api.quote.update(input))
  },

  async deleteQuote(quoteId: string): Promise<void> {
    const api = requireFurstarApi()
    unwrapResult(await api.quote.delete({ quoteId }))
  },

  async reorderQuotes(characterId: string, orderedIds: string[]): Promise<Quote[]> {
    const api = requireFurstarApi()
    return unwrapResult(await api.quote.reorder({ characterId, orderedIds }))
  }
}
