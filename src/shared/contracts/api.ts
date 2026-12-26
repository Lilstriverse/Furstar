import type { AppInfo } from './app'
import type { Artist, Artwork, ArtworkMedia } from './artwork'
import type { BackupRun } from './backup'
import type { CharacterDetail, CharacterSummary } from './character'
import type { BackupKind, SceneCode } from './constants'
import type { CONTRACT_VERSION } from './constants'
import type { ApiResult } from './errors'
import type {
  ArtworkIdInput,
  AttachArtworkMediaInput,
  AttachTimelineMediaInput,
  CharacterIdInput,
  CreateArtistInput,
  CreateArtworkInput,
  CreateCharacterInput,
  CreatePlaceInput,
  CreateQuoteInput,
  CreateRelationshipInput,
  CreateStoryDocumentInput,
  CreateTimelineEventInput,
  CreateVaultInput,
  DetachArtworkMediaInput,
  DetachTimelineMediaInput,
  ListArtworksInput,
  ListCharactersInput,
  ListRelationshipsInput,
  MediaImportInput,
  OpenVaultInput,
  PickDirectoryInput,
  PickImageInput,
  QuoteIdInput,
  RelationshipIdInput,
  ReorderInput,
  SceneMarkersQuery,
  SearchQueryInput,
  SetFullscreenInput,
  SetPlacementInput,
  StoryDocumentIdInput,
  TimelineEventIdInput,
  UpdateArtistInput,
  UpdateArtworkInput,
  UpdateCharacterInput,
  UpdateDisplaySettingsInput,
  UpdateMusicSettingsInput,
  UpdatePlaceInput,
  UpdateProfileInput,
  UpdateQuoteInput,
  UpdateRelationshipInput,
  UpdateStoryDocumentInput,
  UpdateTimelineEventInput
} from './inputs'
import type { AudioTrackId, PlaylistId } from './ids'
import type { MediaImportResult, MediaVariant, PickImageResult } from './media'
import type {
  AddTrackToPlaylistInput,
  DeleteTrackInput,
  ImportAudioInput,
  ImportAudioResult,
  MusicLibrary,
  PickAudioResult,
  PlaylistTrack,
  RemoveTrackFromPlaylistInput
} from './music'
import type { CharacterPlacement } from './placement'
import type { Place, PlaceNode } from './place'
import type { Quote } from './quote'
import type { Realm } from './realm'
import type { Relationship } from './relationship'
import type { Scene, SceneMarker } from './scene'
import type { SearchResponse } from './search'
import type { AppSettings, SettingsSnapshot, UserProfile } from './settings'
import type { Status } from './status'
import type { StoryDocument } from './story'
import type { TimelineEvent, TimelineEventMedia } from './timeline'
import type { PickDirectoryResult, RestorePreview, RestoreResult, VaultStatus } from './vault'

/**
 * Preload 暴露的唯一 API 面（window.furstar）。
 * 所有 IPC 方法统一返回 ApiResult<T>；媒体 URL 是唯一的同步构造器。
 * 渲染层不得直接访问 ipcRenderer、Node、文件系统或数据库。
 */
export interface FurstarApi {
  readonly contractVersion: typeof CONTRACT_VERSION

  app: {
    info(): Promise<ApiResult<AppInfo>>
    quit(): Promise<ApiResult<void>>
    setFullscreen(input: SetFullscreenInput): Promise<ApiResult<{ fullscreen: boolean }>>
  }

  vault: {
    status(): Promise<ApiResult<VaultStatus>>
    pickDirectory(input: PickDirectoryInput): Promise<ApiResult<PickDirectoryResult>>
    open(input: OpenVaultInput): Promise<ApiResult<VaultStatus>>
    create(input: CreateVaultInput): Promise<ApiResult<VaultStatus>>
  }

  media: {
    pickImage(input: PickImageInput): Promise<ApiResult<PickImageResult>>
    importImage(input: MediaImportInput): Promise<ApiResult<MediaImportResult>>
    /** 只接受媒体 ID；返回受控协议 URL，mediaId 为空时返回 null。 */
    url(mediaId: string | null, variant?: MediaVariant): string | null
  }

  realm: {
    list(): Promise<ApiResult<Realm[]>>
  }

  scene: {
    list(): Promise<ApiResult<Scene[]>>
    get(input: { sceneCode: SceneCode }): Promise<ApiResult<Scene | null>>
    getMarkers(input: SceneMarkersQuery): Promise<ApiResult<SceneMarker[]>>
  }

  place: {
    tree(input: { realmId: string }): Promise<ApiResult<PlaceNode[]>>
    get(input: { placeId: string }): Promise<ApiResult<Place | null>>
    create(input: CreatePlaceInput): Promise<ApiResult<Place>>
    update(input: UpdatePlaceInput): Promise<ApiResult<Place>>
  }

  character: {
    list(input: ListCharactersInput): Promise<ApiResult<CharacterSummary[]>>
    get(input: { characterId: string }): Promise<ApiResult<CharacterDetail | null>>
    create(input: CreateCharacterInput): Promise<ApiResult<CharacterDetail>>
    update(input: UpdateCharacterInput): Promise<ApiResult<CharacterDetail>>
    softDelete(input: {
      characterId: string
    }): Promise<ApiResult<{ characterId: string; deletedAt: string }>>
    setPlacement(input: SetPlacementInput): Promise<ApiResult<CharacterPlacement>>
    getQuotes(input: { characterId: string }): Promise<ApiResult<Quote[]>>
  }

  status: {
    list(): Promise<ApiResult<Status[]>>
    setCurrent(input: {
      characterId: string
      statusId: string
    }): Promise<ApiResult<{ characterId: string; statusId: string; changedAt: string }>>
  }

  story: {
    listByCharacter(input: CharacterIdInput): Promise<ApiResult<StoryDocument[]>>
    create(input: CreateStoryDocumentInput): Promise<ApiResult<StoryDocument>>
    update(input: UpdateStoryDocumentInput): Promise<ApiResult<StoryDocument>>
    reorder(input: ReorderInput): Promise<ApiResult<StoryDocument[]>>
    softDelete(
      input: StoryDocumentIdInput
    ): Promise<ApiResult<{ documentId: string; deletedAt: string }>>
  }

  timeline: {
    listByCharacter(input: CharacterIdInput): Promise<ApiResult<TimelineEvent[]>>
    create(input: CreateTimelineEventInput): Promise<ApiResult<TimelineEvent>>
    update(input: UpdateTimelineEventInput): Promise<ApiResult<TimelineEvent>>
    reorder(input: ReorderInput): Promise<ApiResult<TimelineEvent[]>>
    attachMedia(input: AttachTimelineMediaInput): Promise<ApiResult<TimelineEventMedia>>
    listMedia(input: TimelineEventIdInput): Promise<ApiResult<TimelineEventMedia[]>>
    detachMedia(
      input: DetachTimelineMediaInput
    ): Promise<ApiResult<{ eventId: string; mediaId: string }>>
    softDelete(
      input: TimelineEventIdInput
    ): Promise<ApiResult<{ eventId: string; deletedAt: string }>>
  }

  artwork: {
    list(input: ListArtworksInput): Promise<ApiResult<Artwork[]>>
    listByCharacter(input: CharacterIdInput): Promise<ApiResult<Artwork[]>>
    create(input: CreateArtworkInput): Promise<ApiResult<Artwork>>
    update(input: UpdateArtworkInput): Promise<ApiResult<Artwork>>
    attachMedia(input: AttachArtworkMediaInput): Promise<ApiResult<ArtworkMedia>>
    listMedia(input: ArtworkIdInput): Promise<ApiResult<ArtworkMedia[]>>
    detachMedia(
      input: DetachArtworkMediaInput
    ): Promise<ApiResult<{ artworkId: string; mediaId: string }>>
    softDelete(input: ArtworkIdInput): Promise<ApiResult<{ artworkId: string; deletedAt: string }>>
  }

  artist: {
    list(): Promise<ApiResult<Artist[]>>
    create(input: CreateArtistInput): Promise<ApiResult<Artist>>
    update(input: UpdateArtistInput): Promise<ApiResult<Artist>>
  }

  relationship: {
    list(input: ListRelationshipsInput): Promise<ApiResult<Relationship[]>>
    create(input: CreateRelationshipInput): Promise<ApiResult<Relationship>>
    update(input: UpdateRelationshipInput): Promise<ApiResult<Relationship>>
    delete(input: RelationshipIdInput): Promise<ApiResult<{ relationshipId: string }>>
  }

  quote: {
    listByCharacter(input: CharacterIdInput): Promise<ApiResult<Quote[]>>
    create(input: CreateQuoteInput): Promise<ApiResult<Quote>>
    update(input: UpdateQuoteInput): Promise<ApiResult<Quote>>
    delete(input: QuoteIdInput): Promise<ApiResult<{ quoteId: string }>>
    reorder(input: ReorderInput): Promise<ApiResult<Quote[]>>
  }

  search: {
    query(input: SearchQueryInput): Promise<ApiResult<SearchResponse>>
    rebuildIndex(): Promise<ApiResult<{ indexedAt: string; documentCount: number }>>
  }

  settings: {
    get(): Promise<ApiResult<SettingsSnapshot>>
    updateProfile(input: UpdateProfileInput): Promise<ApiResult<UserProfile>>
    updateDisplay(input: UpdateDisplaySettingsInput): Promise<ApiResult<AppSettings>>
    updateMusic(input: UpdateMusicSettingsInput): Promise<ApiResult<AppSettings>>
  }

  music: {
    list(): Promise<ApiResult<MusicLibrary>>
    pickAudio(): Promise<ApiResult<PickAudioResult>>
    importAudio(input: ImportAudioInput): Promise<ApiResult<ImportAudioResult>>
    addTrackToPlaylist(input: AddTrackToPlaylistInput): Promise<ApiResult<PlaylistTrack>>
    removeTrackFromPlaylist(
      input: RemoveTrackFromPlaylistInput
    ): Promise<ApiResult<{ playlistId: PlaylistId; trackId: AudioTrackId }>>
    deleteTrack(input: DeleteTrackInput): Promise<ApiResult<{ trackId: AudioTrackId }>>
    /** 只接受曲目 ID；返回受控协议 URL，trackId 为空时返回 null。 */
    url(trackId: AudioTrackId | null | undefined): string | null
  }

  backup: {
    create(input: { kind: BackupKind }): Promise<ApiResult<BackupRun>>
    list(): Promise<ApiResult<BackupRun[]>>
    restorePreview(input: { backupPath: string }): Promise<ApiResult<RestorePreview>>
    restore(input: { backupPath: string; targetPath: string }): Promise<ApiResult<RestoreResult>>
  }
}
