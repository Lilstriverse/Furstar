import type { AppInfo } from './app'
import type { BackupRun } from './backup'
import type { CharacterDetail, CharacterSummary } from './character'
import type { BackupKind, SceneCode } from './constants'
import type { CONTRACT_VERSION } from './constants'
import type { ApiResult } from './errors'
import type {
  CreateCharacterInput,
  CreatePlaceInput,
  CreateVaultInput,
  ListCharactersInput,
  MediaImportInput,
  OpenVaultInput,
  PickDirectoryInput,
  PickImageInput,
  SceneMarkersQuery,
  SearchQueryInput,
  SetPlacementInput,
  UpdateCharacterInput,
  UpdateDisplaySettingsInput,
  UpdateMusicSettingsInput,
  UpdatePlaceInput,
  UpdateProfileInput
} from './inputs'
import type { MediaImportResult, MediaVariant, PickImageResult } from './media'
import type { CharacterPlacement } from './placement'
import type { Place, PlaceNode } from './place'
import type { Quote } from './quote'
import type { Realm } from './realm'
import type { Scene, SceneMarker } from './scene'
import type { SearchResponse } from './search'
import type { AppSettings, SettingsSnapshot, UserProfile } from './settings'
import type { Status } from './status'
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

  backup: {
    create(input: { kind: BackupKind }): Promise<ApiResult<BackupRun>>
    list(): Promise<ApiResult<BackupRun[]>>
    restorePreview(input: { backupPath: string }): Promise<ApiResult<RestorePreview>>
    restore(input: { backupPath: string; targetPath: string }): Promise<ApiResult<RestoreResult>>
  }
}
