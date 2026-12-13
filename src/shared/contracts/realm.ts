import type { Timestamped } from './common'
import type { RealmCode, RealmMode } from './constants'
import type { PlaylistId, RealmId } from './ids'

export interface Realm extends Timestamped {
  id: RealmId
  code: RealmCode
  name: string
  mode: RealmMode
  /** dark 指向 real；独立宇宙为 null */
  baseRealmId: RealmId | null
  themeKey: string
  defaultPlaylistId: PlaylistId | null
  description: string
  sortOrder: number
}

export interface RealmSeed {
  code: RealmCode
  name: string
  mode: RealmMode
  baseRealmCode: RealmCode | null
  themeKey: string
  description: string
  sortOrder: number
}
