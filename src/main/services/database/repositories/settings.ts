import type {
  UpdateDisplaySettingsInput,
  UpdateMusicSettingsInput,
  UpdateProfileInput
} from '../../../../shared/contracts/inputs'
import type {
  AppSettings,
  SettingsSnapshot,
  UserProfile
} from '../../../../shared/contracts/settings'
import { ServiceError } from '../../../errors'
import type { DatabaseHandle } from '../connection'

interface UserProfileRow {
  id: string
  display_name: string
  signature: string
  bio: string
  avatar_media_id: string | null
  created_at: string
  updated_at: string
}

interface AppSettingsRow {
  id: string
  ui_brightness: number
  scene_brightness: number
  music_volume: number
  current_playlist_id: string | null
  current_track_id: string | null
  created_at: string
  updated_at: string
}

function mapProfile(row: UserProfileRow): UserProfile {
  return {
    id: 'singleton',
    displayName: row.display_name,
    signature: row.signature,
    bio: row.bio,
    avatarMediaId: row.avatar_media_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  }
}

function mapSettings(row: AppSettingsRow): AppSettings {
  return {
    id: 'singleton',
    uiBrightness: row.ui_brightness,
    sceneBrightness: row.scene_brightness,
    musicVolume: row.music_volume,
    currentPlaylistId: row.current_playlist_id,
    currentTrackId: row.current_track_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  }
}

/** 单例行缺失时按 seed 默认值补齐，保证只读接口总能返回完整实体。 */
function ensureDefaults(db: DatabaseHandle): void {
  const now = new Date().toISOString()
  db.prepare(
    `INSERT OR IGNORE INTO app_settings (
       id, ui_brightness, scene_brightness, music_volume, current_playlist_id,
       current_track_id, created_at, updated_at
     ) VALUES ('singleton', 70, 70, 60, NULL, NULL, ?, ?)`
  ).run(now, now)
  db.prepare(
    `INSERT OR IGNORE INTO user_profile (
       id, display_name, signature, bio, avatar_media_id, created_at, updated_at
     ) VALUES ('singleton', '旅人', '', '', NULL, ?, ?)`
  ).run(now, now)
}

function readProfile(db: DatabaseHandle): UserProfile {
  ensureDefaults(db)
  const row = db.prepare("SELECT * FROM user_profile WHERE id = 'singleton'").get() as
    UserProfileRow | undefined
  if (!row) throw new ServiceError('DATABASE_ERROR')
  return mapProfile(row)
}

function readSettings(db: DatabaseHandle): AppSettings {
  ensureDefaults(db)
  const row = db.prepare("SELECT * FROM app_settings WHERE id = 'singleton'").get() as
    AppSettingsRow | undefined
  if (!row) throw new ServiceError('DATABASE_ERROR')
  return mapSettings(row)
}

function assertMediaExists(db: DatabaseHandle, mediaId: string | null | undefined): void {
  if (!mediaId) return
  const row = db
    .prepare("SELECT id FROM media_assets WHERE id = ? AND status = 'active'")
    .get(mediaId) as { id: string } | undefined
  if (!row) throw new ServiceError('NOT_FOUND', '没有找到对应的媒体文件。')
}

export function getSettingsSnapshot(db: DatabaseHandle): SettingsSnapshot {
  return { profile: readProfile(db), settings: readSettings(db) }
}

export function updateProfile(db: DatabaseHandle, input: UpdateProfileInput): UserProfile {
  const existing = readProfile(db)
  assertMediaExists(db, input.avatarMediaId)
  const avatarMediaId =
    input.avatarMediaId === undefined ? existing.avatarMediaId : input.avatarMediaId

  db.prepare(
    `UPDATE user_profile
     SET display_name = ?, signature = ?, bio = ?, avatar_media_id = ?, updated_at = ?
     WHERE id = 'singleton'`
  ).run(input.displayName, input.signature, input.bio, avatarMediaId, new Date().toISOString())

  return readProfile(db)
}

export function updateDisplaySettings(
  db: DatabaseHandle,
  input: UpdateDisplaySettingsInput
): AppSettings {
  readSettings(db)
  db.prepare(
    `UPDATE app_settings
     SET ui_brightness = ?, scene_brightness = ?, updated_at = ?
     WHERE id = 'singleton'`
  ).run(input.uiBrightness, input.sceneBrightness, new Date().toISOString())

  return readSettings(db)
}

export function updateMusicSettings(
  db: DatabaseHandle,
  input: UpdateMusicSettingsInput
): AppSettings {
  const existing = readSettings(db)

  if (input.currentPlaylistId) {
    const row = db.prepare('SELECT id FROM playlists WHERE id = ?').get(input.currentPlaylistId) as
      { id: string } | undefined
    if (!row) throw new ServiceError('NOT_FOUND', '没有找到对应的歌单。')
  }
  if (input.currentTrackId) {
    const row = db.prepare('SELECT id FROM audio_tracks WHERE id = ?').get(input.currentTrackId) as
      { id: string } | undefined
    if (!row) throw new ServiceError('NOT_FOUND', '没有找到对应的曲目。')
  }

  const playlistId =
    input.currentPlaylistId === undefined ? existing.currentPlaylistId : input.currentPlaylistId
  const trackId =
    input.currentTrackId === undefined ? existing.currentTrackId : input.currentTrackId

  db.prepare(
    `UPDATE app_settings
     SET music_volume = ?, current_playlist_id = ?, current_track_id = ?, updated_at = ?
     WHERE id = 'singleton'`
  ).run(input.musicVolume, playlistId, trackId, new Date().toISOString())

  return readSettings(db)
}
