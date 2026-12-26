import { randomUUID } from 'node:crypto'
import { basename, extname } from 'node:path'
import type { AudioSourceKind } from '../../../../shared/contracts/constants'
import type {
  AddTrackToPlaylistInput,
  AudioTrack,
  DeleteTrackInput,
  ImportAudioInput,
  ImportAudioResult,
  MusicLibrary,
  Playlist,
  PlaylistTrack,
  RemoveTrackFromPlaylistInput
} from '../../../../shared/contracts/music'
import { ServiceError } from '../../../errors'
import type { DatabaseHandle } from '../connection'

export interface ImportedAudioFile {
  storageKey: string
  byteSize: number
}

/** 音乐文件存储端口：由 MusicService 实现，仓储只负责数据库写入与事务。 */
export interface AudioFileStore {
  importAudio(sourcePath: string): ImportedAudioFile
  removeImportedAudio(storageKey: string): void
}

interface PlaylistRow {
  id: string
  realm_id: string
  name: string
  loop_mode: string
  created_at: string
  updated_at: string
}

interface AudioTrackRow {
  id: string
  title: string
  duration_ms: number
  storage_key: string
  source_kind: string
  created_at: string
  updated_at: string
}

interface PlaylistTrackRow {
  playlist_id: string
  track_id: string
  sort_order: number
}

function mapPlaylist(row: PlaylistRow): Playlist {
  return {
    id: row.id,
    realmId: row.realm_id,
    name: row.name,
    loopMode: row.loop_mode as Playlist['loopMode'],
    createdAt: row.created_at,
    updatedAt: row.updated_at
  }
}

function mapTrack(row: AudioTrackRow): AudioTrack {
  return {
    id: row.id,
    title: row.title,
    durationMs: row.duration_ms,
    storageKey: row.storage_key,
    sourceKind: row.source_kind as AudioSourceKind,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  }
}

function mapPlaylistTrack(row: PlaylistTrackRow): PlaylistTrack {
  return {
    playlistId: row.playlist_id,
    trackId: row.track_id,
    sortOrder: row.sort_order
  }
}

export function listPlaylists(db: DatabaseHandle): Playlist[] {
  const rows = db
    .prepare('SELECT * FROM playlists ORDER BY created_at ASC, rowid ASC')
    .all() as unknown as PlaylistRow[]
  return rows.map(mapPlaylist)
}

export function listAudioTracks(db: DatabaseHandle): AudioTrack[] {
  const rows = db
    .prepare('SELECT * FROM audio_tracks ORDER BY created_at ASC, rowid ASC')
    .all() as unknown as AudioTrackRow[]
  return rows.map(mapTrack)
}

/** 歌单内曲目按 sort_order 排序，保证播放顺序稳定。 */
export function listPlaylistTracks(db: DatabaseHandle): PlaylistTrack[] {
  const rows = db
    .prepare('SELECT * FROM playlist_tracks ORDER BY playlist_id ASC, sort_order ASC, rowid ASC')
    .all() as unknown as PlaylistTrackRow[]
  return rows.map(mapPlaylistTrack)
}

export function getPlaylist(db: DatabaseHandle, playlistId: string): Playlist | null {
  const row = db.prepare('SELECT * FROM playlists WHERE id = ?').get(playlistId) as
    PlaylistRow | undefined
  return row ? mapPlaylist(row) : null
}

export function getAudioTrack(db: DatabaseHandle, trackId: string): AudioTrack | null {
  const row = db.prepare('SELECT * FROM audio_tracks WHERE id = ?').get(trackId) as
    AudioTrackRow | undefined
  return row ? mapTrack(row) : null
}

export function getPlaylistTrack(
  db: DatabaseHandle,
  playlistId: string,
  trackId: string
): PlaylistTrack | null {
  const row = db
    .prepare('SELECT * FROM playlist_tracks WHERE playlist_id = ? AND track_id = ?')
    .get(playlistId, trackId) as PlaylistTrackRow | undefined
  return row ? mapPlaylistTrack(row) : null
}

export function listMusicLibrary(db: DatabaseHandle): MusicLibrary {
  return {
    playlists: listPlaylists(db),
    tracks: listAudioTracks(db),
    playlistTracks: listPlaylistTracks(db)
  }
}

function requirePlaylist(db: DatabaseHandle, playlistId: string): Playlist {
  const playlist = getPlaylist(db, playlistId)
  if (!playlist) throw new ServiceError('NOT_FOUND', '没有找到对应的歌单。')
  return playlist
}

function requireTrack(db: DatabaseHandle, trackId: string): AudioTrack {
  const track = getAudioTrack(db, trackId)
  if (!track) throw new ServiceError('NOT_FOUND', '没有找到对应的曲目。')
  return track
}

function nextPlaylistSortOrder(db: DatabaseHandle, playlistId: string): number {
  const row = db
    .prepare(
      `SELECT COALESCE(MAX(sort_order), -1) + 1 AS next
       FROM playlist_tracks WHERE playlist_id = ?`
    )
    .get(playlistId) as { next: number }
  return row.next
}

function defaultTrackTitle(sourcePath: string): string {
  const filename = basename(sourcePath, extname(sourcePath)).trim()
  return filename.length > 0 ? filename : '未命名曲目'
}

export function importAudioTrack(
  db: DatabaseHandle,
  input: ImportAudioInput,
  files: AudioFileStore
): ImportAudioResult {
  requirePlaylist(db, input.playlistId)
  const imported = files.importAudio(input.sourcePath)
  const id = randomUUID()
  const now = new Date().toISOString()
  const title = input.title?.trim() || defaultTrackTitle(input.sourcePath)
  const sortOrder = nextPlaylistSortOrder(db, input.playlistId)

  try {
    db.transaction(() => {
      db.prepare(
        `INSERT INTO audio_tracks (
           id, title, duration_ms, storage_key, source_kind, created_at, updated_at
         ) VALUES (?, ?, 0, ?, 'imported', ?, ?)`
      ).run(id, title, imported.storageKey, now, now)
      db.prepare(
        `INSERT INTO playlist_tracks (playlist_id, track_id, sort_order)
         VALUES (?, ?, ?)`
      ).run(input.playlistId, id, sortOrder)
    })()
  } catch (error) {
    files.removeImportedAudio(imported.storageKey)
    throw error
  }

  const track = getAudioTrack(db, id)
  if (!track) throw new ServiceError('DATABASE_ERROR')
  return {
    track,
    playlistTrack: { playlistId: input.playlistId, trackId: id, sortOrder }
  }
}

export function addTrackToPlaylist(
  db: DatabaseHandle,
  input: AddTrackToPlaylistInput
): PlaylistTrack {
  requirePlaylist(db, input.playlistId)
  requireTrack(db, input.trackId)
  const existing = getPlaylistTrack(db, input.playlistId, input.trackId)
  if (existing) return existing

  const sortOrder = nextPlaylistSortOrder(db, input.playlistId)
  db.prepare(
    `INSERT INTO playlist_tracks (playlist_id, track_id, sort_order)
     VALUES (?, ?, ?)`
  ).run(input.playlistId, input.trackId, sortOrder)
  return { playlistId: input.playlistId, trackId: input.trackId, sortOrder }
}

export function removeTrackFromPlaylist(
  db: DatabaseHandle,
  input: RemoveTrackFromPlaylistInput
): { playlistId: string; trackId: string } {
  const result = db
    .prepare('DELETE FROM playlist_tracks WHERE playlist_id = ? AND track_id = ?')
    .run(input.playlistId, input.trackId)
  if (result.changes === 0) {
    throw new ServiceError('NOT_FOUND', '歌单中没有找到对应曲目。')
  }
  return { playlistId: input.playlistId, trackId: input.trackId }
}

export function deleteTrack(
  db: DatabaseHandle,
  input: DeleteTrackInput,
  files: AudioFileStore
): { trackId: string } {
  const track = requireTrack(db, input.trackId)
  const now = new Date().toISOString()

  db.transaction(() => {
    db.prepare(
      `UPDATE app_settings
       SET current_track_id = NULL, updated_at = ?
       WHERE current_track_id = ?`
    ).run(now, input.trackId)
    db.prepare('DELETE FROM audio_tracks WHERE id = ?').run(input.trackId)
  })()

  if (track.sourceKind === 'imported') {
    files.removeImportedAudio(track.storageKey)
  }
  return { trackId: input.trackId }
}
