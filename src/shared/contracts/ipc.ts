import type { AppInfo } from './app'
import type { Artwork, ArtworkMedia } from './artwork'
import type { BackupRun } from './backup'
import type { CharacterDetail, CharacterSummary } from './character'
import type { BackupKind, SceneCode } from './constants'
import type {
  AttachMediaInput,
  CreateArtworkInput,
  CreateCharacterInput,
  CreatePlaceInput,
  CreateStoryDocumentInput,
  CreateTimelineEventInput,
  CreateVaultInput,
  ListCharactersInput,
  MediaImportInput,
  OpenVaultInput,
  PickDirectoryInput,
  PickImageInput,
  ReorderInput,
  SceneMarkersQuery,
  SearchQueryInput,
  SetPlacementInput,
  UpdateArtworkInput,
  UpdateCharacterInput,
  UpdateDisplaySettingsInput,
  UpdateMusicSettingsInput,
  UpdatePlaceInput,
  UpdateProfileInput,
  UpdateStoryDocumentInput,
  UpdateTimelineEventInput
} from './inputs'
import type { MediaImportResult, PickImageResult } from './media'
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

  'story.listByCharacter': { request: { characterId: string }; response: StoryDocument[] }
  'story.create': { request: CreateStoryDocumentInput; response: StoryDocument }
  'story.update': { request: UpdateStoryDocumentInput; response: StoryDocument }
  'story.reorder': { request: ReorderInput; response: StoryDocument[] }

  'timeline.listByCharacter': { request: { characterId: string }; response: TimelineEvent[] }
  'timeline.create': { request: CreateTimelineEventInput; response: TimelineEvent }
  'timeline.update': { request: UpdateTimelineEventInput; response: TimelineEvent }
  'timeline.reorder': { request: ReorderInput; response: TimelineEvent[] }
  'timeline.attachMedia': {
    request: AttachMediaInput & { eventId: string }
    response: TimelineEventMedia
  }

  'artwork.listByCharacter': { request: { characterId: string }; response: Artwork[] }
  'artwork.create': { request: CreateArtworkInput; response: Artwork }
  'artwork.update': { request: UpdateArtworkInput; response: Artwork }
  'artwork.attachMedia': {
    request: AttachMediaInput & { artworkId: string }
    response: ArtworkMedia
  }

  'relationship.list': { request: { characterId?: string }; response: Relationship[] }
  'relationship.create': {
    request: Omit<Relationship, 'id' | 'createdAt' | 'updatedAt'>
    response: Relationship
  }
  'relationship.update': {
    request: {
      relationshipId: string
      patch: Partial<Pick<Relationship, 'label' | 'note' | 'sortOrder'>>
    }
    response: Relationship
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
  timelineListByCharacter: 'timeline.listByCharacter',
  timelineCreate: 'timeline.create',
  timelineUpdate: 'timeline.update',
  timelineReorder: 'timeline.reorder',
  timelineAttachMedia: 'timeline.attachMedia',
  artworkListByCharacter: 'artwork.listByCharacter',
  artworkCreate: 'artwork.create',
  artworkUpdate: 'artwork.update',
  artworkAttachMedia: 'artwork.attachMedia',
  relationshipList: 'relationship.list',
  relationshipCreate: 'relationship.create',
  relationshipUpdate: 'relationship.update',
  searchQuery: 'search.query',
  searchRebuildIndex: 'search.rebuildIndex',
  settingsGet: 'settings.get',
  settingsUpdateProfile: 'settings.updateProfile',
  settingsUpdateDisplay: 'settings.updateDisplay',
  settingsUpdateMusic: 'settings.updateMusic',
  backupCreate: 'backup.create',
  backupList: 'backup.list',
  backupRestorePreview: 'backup.restorePreview',
  backupRestore: 'backup.restore'
} as const satisfies Record<string, IpcChannel>
