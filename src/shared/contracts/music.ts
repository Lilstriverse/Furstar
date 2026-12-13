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
