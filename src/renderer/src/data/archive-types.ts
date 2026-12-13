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
  Place,
  Quote,
  Realm,
  Scene,
  SetPlacementInput,
  SettingsSnapshot,
  Status,
  StoryDocument,
  TimelineEvent,
  UpdateCharacterInput,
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
  artists: Artist[]
  artworks: Artwork[]
  artworkCharacters: ArtworkCharacter[]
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
 * A1 的真实 IPC 就绪后，新增 `ipc-archive-adapter.ts` 实现同一接口，
 * 并把 `archive-store.ts` 中的实例换掉即可，页面无需改动。
 */
export interface ArchiveAdapter {
  loadSnapshot(): Promise<ArchiveSnapshot>
  createCharacter(input: CreateCharacterInput): Promise<CharacterSummary>
  updateCharacter(input: UpdateCharacterInput): Promise<CharacterDetail>
  getCharacterDetail(characterId: string): Promise<CharacterDetail | null>
  /** 移动角色（结束旧出现记录并新建）。Wave 3 只允许地球表面与太阳系空间。 */
  setPlacement(input: SetPlacementInput): Promise<CharacterDetail>
  updateProfile(patch: ProfilePatch): Promise<UserProfile>
  updateSettings(patch: SettingsPatch): Promise<AppSettings>
}
