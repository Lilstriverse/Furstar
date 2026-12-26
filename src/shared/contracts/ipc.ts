import type { AppInfo } from './app'
import type { Artist, Artwork, ArtworkMedia } from './artwork'
import type { BackupRun } from './backup'
import type { CharacterDetail, CharacterSummary } from './character'
import type { BackupKind, SceneCode } from './constants'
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
import type { MediaImportResult, PickImageResult } from './media'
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
import type {
  ExportResult,
  PickDirectoryResult,
  RestorePreview,
  RestoreResult,
  VaultStatus
} from './vault'

/** 所有通道名与请求/响应类型在此冻结。A1 实现 handler，A2/A3 只能通过 preload 调用。 */
export interface IpcContract {
  'app.info': { request: void; response: AppInfo }
  'app.quit': { request: void; response: void }
  'app.setFullscreen': { request: SetFullscreenInput; response: { fullscreen: boolean } }

  'vault.open': { request: OpenVaultInput; response: VaultStatus }
  'vault.create': { request: CreateVaultInput; response: VaultStatus }
  'vault.status': { request: void; response: VaultStatus }
  'vault.pickDirectory': { request: PickDirectoryInput; response: PickDirectoryResult }
  'vault.export': { request: { targetPath: string }; response: ExportResult }
  'vault.restore': { request: { backupPath: string; targetPath: string }; response: RestoreResult }

  'media.pickImage': { request: PickImageInput; response: PickImageResult }
  'media.import': { request: MediaImportInput; response: MediaImportResult }

  'realm.list': { request: void; response: Realm[] }

  'scene.list': { request: void; response: Scene[] }
  'scene.get': { request: { sceneCode: SceneCode }; response: Scene | null }
  'scene.getMarkers': { request: SceneMarkersQuery; response: SceneMarker[] }

  'place.tree': { request: { realmId: string }; response: PlaceNode[] }
  'place.get': { request: { placeId: string }; response: Place | null }
  'place.create': { request: CreatePlaceInput; response: Place }
  'place.update': { request: UpdatePlaceInput; response: Place }

  'character.list': { request: ListCharactersInput; response: CharacterSummary[] }
  'character.get': { request: { characterId: string }; response: CharacterDetail | null }
  'character.create': { request: CreateCharacterInput; response: CharacterDetail }
  'character.update': { request: UpdateCharacterInput; response: CharacterDetail }
  'character.softDelete': {
    request: { characterId: string }
    response: { characterId: string; deletedAt: string }
  }
  'character.setPlacement': { request: SetPlacementInput; response: CharacterPlacement }
  'character.getQuotes': { request: { characterId: string }; response: Quote[] }

  'status.list': { request: void; response: Status[] }
  'status.setCurrent': {
    request: { characterId: string; statusId: string }
    response: { characterId: string; statusId: string; changedAt: string }
  }

  'story.listByCharacter': { request: CharacterIdInput; response: StoryDocument[] }
  'story.create': { request: CreateStoryDocumentInput; response: StoryDocument }
  'story.update': { request: UpdateStoryDocumentInput; response: StoryDocument }
  'story.reorder': { request: ReorderInput; response: StoryDocument[] }
  'story.softDelete': {
    request: StoryDocumentIdInput
    response: { documentId: string; deletedAt: string }
  }

  'timeline.listByCharacter': { request: CharacterIdInput; response: TimelineEvent[] }
  'timeline.create': { request: CreateTimelineEventInput; response: TimelineEvent }
  'timeline.update': { request: UpdateTimelineEventInput; response: TimelineEvent }
  'timeline.reorder': { request: ReorderInput; response: TimelineEvent[] }
  'timeline.attachMedia': {
    request: AttachTimelineMediaInput
    response: TimelineEventMedia
  }
  'timeline.listMedia': { request: TimelineEventIdInput; response: TimelineEventMedia[] }
  'timeline.detachMedia': {
    request: DetachTimelineMediaInput
    response: { eventId: string; mediaId: string }
  }
  'timeline.softDelete': {
    request: TimelineEventIdInput
    response: { eventId: string; deletedAt: string }
  }

  'artwork.list': { request: ListArtworksInput; response: Artwork[] }
  'artwork.listByCharacter': { request: CharacterIdInput; response: Artwork[] }
  'artwork.create': { request: CreateArtworkInput; response: Artwork }
  'artwork.update': { request: UpdateArtworkInput; response: Artwork }
  'artwork.attachMedia': {
    request: AttachArtworkMediaInput
    response: ArtworkMedia
  }
  'artwork.listMedia': { request: ArtworkIdInput; response: ArtworkMedia[] }
  'artwork.detachMedia': {
    request: DetachArtworkMediaInput
    response: { artworkId: string; mediaId: string }
  }
  'artwork.softDelete': {
    request: ArtworkIdInput
    response: { artworkId: string; deletedAt: string }
  }

  'artist.list': { request: void; response: Artist[] }
  'artist.create': { request: CreateArtistInput; response: Artist }
  'artist.update': { request: UpdateArtistInput; response: Artist }

  'quote.listByCharacter': { request: CharacterIdInput; response: Quote[] }
  'quote.create': { request: CreateQuoteInput; response: Quote }
  'quote.update': { request: UpdateQuoteInput; response: Quote }
  'quote.delete': { request: QuoteIdInput; response: { quoteId: string } }
  'quote.reorder': { request: ReorderInput; response: Quote[] }

  'relationship.list': { request: ListRelationshipsInput; response: Relationship[] }
  'relationship.create': {
    request: CreateRelationshipInput
    response: Relationship
  }
  'relationship.update': {
    request: UpdateRelationshipInput
    response: Relationship
  }
  'relationship.delete': {
    request: RelationshipIdInput
    response: { relationshipId: string }
  }

  'search.query': { request: SearchQueryInput; response: SearchResponse }
  'search.rebuildIndex': {
    request: void
    response: { indexedAt: string; documentCount: number }
  }

  'settings.get': { request: void; response: SettingsSnapshot }
  'settings.updateProfile': { request: UpdateProfileInput; response: UserProfile }
  'settings.updateDisplay': { request: UpdateDisplaySettingsInput; response: AppSettings }
  'settings.updateMusic': { request: UpdateMusicSettingsInput; response: AppSettings }

  'music.list': { request: void; response: MusicLibrary }
  'music.pickAudio': { request: void; response: PickAudioResult }
  'music.importAudio': { request: ImportAudioInput; response: ImportAudioResult }
  'music.addTrackToPlaylist': { request: AddTrackToPlaylistInput; response: PlaylistTrack }
  'music.removeTrackFromPlaylist': {
    request: RemoveTrackFromPlaylistInput
    response: { playlistId: PlaylistId; trackId: AudioTrackId }
  }
  'music.deleteTrack': {
    request: DeleteTrackInput
    response: { trackId: AudioTrackId }
  }

  'backup.create': { request: { kind: BackupKind }; response: BackupRun }
  'backup.list': { request: void; response: BackupRun[] }
  'backup.restorePreview': { request: { backupPath: string }; response: RestorePreview }
  'backup.restore': { request: { backupPath: string; targetPath: string }; response: RestoreResult }
}

export type IpcChannel = keyof IpcContract
export type IpcRequest<K extends IpcChannel> = IpcContract[K]['request']
export type IpcResponse<K extends IpcChannel> = IpcContract[K]['response']

export const IPC_CHANNELS = {
  appInfo: 'app.info',
  appQuit: 'app.quit',
  appSetFullscreen: 'app.setFullscreen',
  vaultOpen: 'vault.open',
  vaultCreate: 'vault.create',
  vaultStatus: 'vault.status',
  vaultPickDirectory: 'vault.pickDirectory',
  vaultExport: 'vault.export',
  vaultRestore: 'vault.restore',
  mediaPickImage: 'media.pickImage',
  mediaImport: 'media.import',
  realmList: 'realm.list',
  sceneList: 'scene.list',
  sceneGet: 'scene.get',
  sceneGetMarkers: 'scene.getMarkers',
  placeTree: 'place.tree',
  placeGet: 'place.get',
  placeCreate: 'place.create',
  placeUpdate: 'place.update',
  characterList: 'character.list',
  characterGet: 'character.get',
  characterCreate: 'character.create',
  characterUpdate: 'character.update',
  characterSoftDelete: 'character.softDelete',
  characterSetPlacement: 'character.setPlacement',
  characterGetQuotes: 'character.getQuotes',
  statusList: 'status.list',
  statusSetCurrent: 'status.setCurrent',
  storyListByCharacter: 'story.listByCharacter',
  storyCreate: 'story.create',
  storyUpdate: 'story.update',
  storyReorder: 'story.reorder',
  storySoftDelete: 'story.softDelete',
  timelineListByCharacter: 'timeline.listByCharacter',
  timelineCreate: 'timeline.create',
  timelineUpdate: 'timeline.update',
  timelineReorder: 'timeline.reorder',
  timelineAttachMedia: 'timeline.attachMedia',
  timelineListMedia: 'timeline.listMedia',
  timelineDetachMedia: 'timeline.detachMedia',
  timelineSoftDelete: 'timeline.softDelete',
  artworkList: 'artwork.list',
  artworkListByCharacter: 'artwork.listByCharacter',
  artworkCreate: 'artwork.create',
  artworkUpdate: 'artwork.update',
  artworkAttachMedia: 'artwork.attachMedia',
  artworkListMedia: 'artwork.listMedia',
  artworkDetachMedia: 'artwork.detachMedia',
  artworkSoftDelete: 'artwork.softDelete',
  artistList: 'artist.list',
  artistCreate: 'artist.create',
  artistUpdate: 'artist.update',
  quoteListByCharacter: 'quote.listByCharacter',
  quoteCreate: 'quote.create',
  quoteUpdate: 'quote.update',
  quoteDelete: 'quote.delete',
  quoteReorder: 'quote.reorder',
  relationshipList: 'relationship.list',
  relationshipCreate: 'relationship.create',
  relationshipUpdate: 'relationship.update',
  relationshipDelete: 'relationship.delete',
  searchQuery: 'search.query',
  searchRebuildIndex: 'search.rebuildIndex',
  settingsGet: 'settings.get',
  settingsUpdateProfile: 'settings.updateProfile',
  settingsUpdateDisplay: 'settings.updateDisplay',
  settingsUpdateMusic: 'settings.updateMusic',
  musicList: 'music.list',
  musicPickAudio: 'music.pickAudio',
  musicImportAudio: 'music.importAudio',
  musicAddTrackToPlaylist: 'music.addTrackToPlaylist',
  musicRemoveTrackFromPlaylist: 'music.removeTrackFromPlaylist',
  musicDeleteTrack: 'music.deleteTrack',
  backupCreate: 'backup.create',
  backupList: 'backup.list',
  backupRestorePreview: 'backup.restorePreview',
  backupRestore: 'backup.restore'
} as const satisfies Record<string, IpcChannel>
