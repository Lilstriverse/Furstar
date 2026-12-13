import type { Timestamped } from './common'
import type { MediaAssetId, PlaylistId } from './ids'

export interface UserProfile extends Timestamped {
  /** 单行表；无密码、无账号、无认证 */
  id: 'singleton'
  displayName: string
  signature: string
  bio: string
  avatarMediaId: MediaAssetId | null
}

export interface AppSettings extends Timestamped {
  id: 'singleton'
  /** 0–100，界面亮度 */
  uiBrightness: number
  /** 0–100，场景亮度；与界面亮度独立保存 */
  sceneBrightness: number
  /** 0–100 */
  musicVolume: number
  currentPlaylistId: PlaylistId | null
  currentTrackId: string | null
}

export interface SettingsSnapshot {
  profile: UserProfile
  settings: AppSettings
}
