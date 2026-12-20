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
  Place,
  Quote,
  Realm,
  Scene,
  SetPlacementInput,
  SettingsSnapshot,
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

/** UI 一次读取的完整档案快照，字段全部来自冻结契约。 */
export interface ArchiveSnapshot {
  realms: Realm[]
  places: Place[]
  scenes: Scene[]
  statuses: Status[]
  characters: Character[]
  placements: CharacterPlacement[]
  quotes: Quote[]
  stories: StoryDocument[]
  timelineEvents: TimelineEvent[]
  timelineMedia: TimelineEventMedia[]
  artists: Artist[]
  artworks: Artwork[]
  artworkCharacters: ArtworkCharacter[]
  artworkMedia: ArtworkMedia[]
  settings: SettingsSnapshot
}

export type ProfilePatch = Partial<
  Pick<UserProfile, 'displayName' | 'signature' | 'bio' | 'avatarMediaId'>
>

export type SettingsPatch = Partial<
  Pick<
    AppSettings,
    'uiBrightness' | 'sceneBrightness' | 'musicVolume' | 'currentPlaylistId' | 'currentTrackId'
  >
>

/**
 * 渲染层与数据层之间唯一的接口。
 *
 * Wave 1 使用 `data/mock/mock-archive-adapter.ts`；
 * 真实 IPC 就绪后使用 `ipc-archive-adapter.ts` 实现同一接口，
 * 页面无需感知底层来源。
 */
export interface ArchiveAdapter {
  loadSnapshot(): Promise<ArchiveSnapshot>
  createCharacter(input: CreateCharacterInput): Promise<CharacterSummary>
  updateCharacter(input: UpdateCharacterInput): Promise<CharacterDetail>
  getCharacterDetail(characterId: string): Promise<CharacterDetail | null>
  deleteCharacter(characterId: string): Promise<void>
  /** 移动角色（结束旧出现记录并新建）。只允许地球表面与太阳系空间。 */
  setPlacement(input: SetPlacementInput): Promise<CharacterDetail>
  updateProfile(patch: ProfilePatch): Promise<UserProfile>
  updateSettings(patch: SettingsPatch): Promise<AppSettings>

  createStory(input: CreateStoryDocumentInput): Promise<StoryDocument>
  updateStory(input: UpdateStoryDocumentInput): Promise<StoryDocument>
  reorderStories(characterId: string, orderedIds: string[]): Promise<StoryDocument[]>
  deleteStory(documentId: string): Promise<void>

  createTimelineEvent(input: CreateTimelineEventInput): Promise<TimelineEvent>
  updateTimelineEvent(input: UpdateTimelineEventInput): Promise<TimelineEvent>
  reorderTimelineEvents(characterId: string, orderedIds: string[]): Promise<TimelineEvent[]>
  deleteTimelineEvent(eventId: string): Promise<void>
  attachTimelineMedia(input: AttachTimelineMediaInput): Promise<TimelineEventMedia>
  detachTimelineMedia(input: DetachTimelineMediaInput): Promise<void>

  createArtwork(input: CreateArtworkInput): Promise<Artwork>
  updateArtwork(input: UpdateArtworkInput): Promise<Artwork>
  deleteArtwork(artworkId: string): Promise<void>
  attachArtworkMedia(input: AttachArtworkMediaInput): Promise<ArtworkMedia>
  detachArtworkMedia(input: DetachArtworkMediaInput): Promise<void>

  createArtist(input: CreateArtistInput): Promise<Artist>
  updateArtist(input: UpdateArtistInput): Promise<Artist>

  createQuote(input: CreateQuoteInput): Promise<Quote>
  updateQuote(input: UpdateQuoteInput): Promise<Quote>
  deleteQuote(quoteId: string): Promise<void>
  reorderQuotes(characterId: string, orderedIds: string[]): Promise<Quote[]>
}
