import type { Timestamped } from './common'
import type { AudioSourceKind } from './constants'
import type { AudioTrackId, PlaylistId, RealmId } from './ids'

export interface AudioTrack extends Timestamped {
  id: AudioTrackId
  title: string
  durationMs: number
  /** 相对路径；bundled 为应用内置资源，imported 为资料库音频目录 */
  storageKey: string
  sourceKind: AudioSourceKind
}

export interface Playlist extends Timestamped {
  id: PlaylistId
  realmId: RealmId
  name: string
  /** v1 固定顺序循环，不提供随机播放 */
  loopMode: 'sequential'
}

export interface PlaylistTrack {
  playlistId: PlaylistId
  trackId: AudioTrackId
  sortOrder: number
}

export interface MusicLibrary {
  playlists: Playlist[]
  tracks: AudioTrack[]
  playlistTracks: PlaylistTrack[]
}

export interface PickAudioResult {
  path: string | null
}

export interface ImportAudioInput {
  sourcePath: string
  playlistId: PlaylistId
  title?: string
}

export interface ImportAudioResult {
  track: AudioTrack
  playlistTrack: PlaylistTrack
}

export interface AddTrackToPlaylistInput {
  playlistId: PlaylistId
  trackId: AudioTrackId
}

export interface RemoveTrackFromPlaylistInput {
  playlistId: PlaylistId
  trackId: AudioTrackId
}

export interface DeleteTrackInput {
  trackId: AudioTrackId
}

/** 受控音频协议地址：只接受 trackId，不暴露任意文件路径。 */
export function buildAudioTrackUrl(trackId: AudioTrackId | null | undefined): string | null {
  return trackId ? `furstar-audio://track/${encodeURIComponent(trackId)}` : null
}
