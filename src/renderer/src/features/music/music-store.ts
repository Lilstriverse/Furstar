import { create } from 'zustand'
import {
  type AppSettings,
  type AudioTrack,
  type FurstarApi,
  type MusicLibrary,
  type Playlist,
  type Realm,
  type RealmCode
} from '@shared/contracts'
import { useAppUiStore } from '@renderer/ui/app-ui-store'
import { useArchiveStore } from '@renderer/data/archive-store'
import {
  describeArchiveError,
  getFurstarApi,
  unwrapResult
} from '@renderer/data/ipc/furstar-client'

interface MusicStoreState {
  library: MusicLibrary | null
  loading: boolean
  error: string | null
  importing: boolean
  currentPlaylistId: string | null
  currentTrackId: string | null
  isPlaying: boolean
  hasStartedPlayback: boolean
  activeRealmCode: RealmCode | null
  lastAppliedRealmCode: RealmCode | null
  playlistLastTracks: Record<string, string>
  initializedVaultEpoch: number | null

  loadLibrary: () => Promise<void>
  refreshLibrary: () => Promise<void>
  importAudio: (playlistId: string) => Promise<boolean>
  removeTrackFromPlaylist: (playlistId: string, trackId: string) => Promise<void>
  deleteTrack: (trackId: string) => Promise<void>
  selectPlaylist: (playlistId: string) => void
  selectTrack: (playlistId: string, trackId: string) => void
  play: () => void
  pause: () => void
  togglePlay: () => void
  next: () => void
  prev: () => void
  handlePlaybackFailure: (message?: string) => void
  syncRealm: (realmCode: RealmCode) => void
  initializeFromVault: (vaultEpoch: number, settings: AppSettings) => Promise<void>
  resetForVault: () => void
}

function getMusicApi(): FurstarApi['music'] | null {
  return getFurstarApi()?.music ?? null
}

export function resolveAudioTrackUrl(trackId: string | null | undefined): string | null {
  if (!trackId) return null
  const api = getFurstarApi()
  if (!api?.music?.url) return null
  return api.music.url(trackId)
}

export function findPlaylist(
  library: MusicLibrary | null,
  playlistId: string | null
): Playlist | null {
  if (!library || !playlistId) return null
  return library.playlists.find((playlist) => playlist.id === playlistId) ?? null
}

/** 当前歌单内曲目：严格按 playlistTracks.sortOrder 升序，过滤缺失曲目。 */
export function getPlaylistTracks(
  library: MusicLibrary | null,
  playlistId: string | null
): AudioTrack[] {
  if (!library || !playlistId) return []
  const tracksById = new Map(library.tracks.map((track) => [track.id, track]))
  return library.playlistTracks
    .filter((item) => item.playlistId === playlistId)
    .sort((left, right) => left.sortOrder - right.sortOrder)
    .map((item) => tracksById.get(item.trackId))
    .filter((track): track is AudioTrack => Boolean(track))
}

export function findCurrentTrack(
  library: MusicLibrary | null,
  playlistId: string | null,
  trackId: string | null
): AudioTrack | null {
  if (!trackId) return null
  const tracks = getPlaylistTracks(library, playlistId)
  return tracks.find((track) => track.id === trackId) ?? null
}

export function resolvePlaylistForRealm(
  library: MusicLibrary | null,
  realms: readonly Realm[],
  realmCode: RealmCode
): Playlist | null {
  if (!library) return null
  const realm = realms.find((item) => item.code === realmCode)
  if (realm) {
    const byDefault = library.playlists.find((playlist) => playlist.id === realm.defaultPlaylistId)
    if (byDefault) return byDefault
    const byRealm = library.playlists.find((playlist) => playlist.realmId === realm.id)
    if (byRealm) return byRealm
  }
  const byRawRealmId = library.playlists.find((playlist) => playlist.realmId === realmCode)
  if (byRawRealmId) return byRawRealmId
  return null
}

function persistMusicSelection(
  currentPlaylistId: string | null,
  currentTrackId: string | null
): void {
  const api = getFurstarApi()
  if (!api?.settings?.updateMusic) return
  const snapshotVolume = useArchiveStore.getState().snapshot?.settings.settings.musicVolume
  const musicVolume = snapshotVolume ?? useAppUiStore.getState().musicVolume
  void api.settings
    .updateMusic({ musicVolume, currentPlaylistId, currentTrackId })
    .catch(() => undefined)
}

function reconcileSelection(
  state: MusicStoreState,
  library: MusicLibrary
): Pick<
  MusicStoreState,
  'currentPlaylistId' | 'currentTrackId' | 'isPlaying' | 'playlistLastTracks'
> {
  let playlistId = findPlaylist(library, state.currentPlaylistId)?.id ?? null
  if (!playlistId && state.activeRealmCode) {
    const realms = useArchiveStore.getState().snapshot?.realms ?? []
    playlistId = resolvePlaylistForRealm(library, realms, state.activeRealmCode)?.id ?? null
  }
  if (!playlistId) playlistId = library.playlists[0]?.id ?? null

  const tracks = getPlaylistTracks(library, playlistId)
  let trackId: string | null = null
  if (state.currentTrackId && tracks.some((track) => track.id === state.currentTrackId)) {
    trackId = state.currentTrackId
  }
  if (!trackId && playlistId) {
    const remembered = state.playlistLastTracks[playlistId]
    if (remembered && tracks.some((track) => track.id === remembered)) {
      trackId = remembered
    } else {
      trackId = tracks[0]?.id ?? null
    }
  }

  const playlistLastTracks = { ...state.playlistLastTracks }
  if (playlistId && trackId) playlistLastTracks[playlistId] = trackId

  return {
    currentPlaylistId: playlistId,
    currentTrackId: trackId,
    isPlaying: trackId ? state.isPlaying : false,
    playlistLastTracks
  }
}

function applyRealmPlaylist(
  state: MusicStoreState,
  library: MusicLibrary,
  realmCode: RealmCode
): Pick<
  MusicStoreState,
  | 'currentPlaylistId'
  | 'currentTrackId'
  | 'isPlaying'
  | 'playlistLastTracks'
  | 'lastAppliedRealmCode'
> {
  const realms = useArchiveStore.getState().snapshot?.realms ?? []
  const playlist = resolvePlaylistForRealm(library, realms, realmCode)
  if (!playlist) {
    return {
      currentPlaylistId: null,
      currentTrackId: null,
      isPlaying: false,
      playlistLastTracks: state.playlistLastTracks,
      lastAppliedRealmCode: realmCode
    }
  }

  const tracks = getPlaylistTracks(library, playlist.id)
  let trackId: string | null = null
  if (
    state.currentPlaylistId === playlist.id &&
    state.currentTrackId &&
    tracks.some((track) => track.id === state.currentTrackId)
  ) {
    trackId = state.currentTrackId
  }
  if (!trackId) {
    const remembered = state.playlistLastTracks[playlist.id]
    if (remembered && tracks.some((track) => track.id === remembered)) {
      trackId = remembered
    } else {
      trackId = tracks[0]?.id ?? null
    }
  }

  const playlistLastTracks = { ...state.playlistLastTracks }
  if (trackId) playlistLastTracks[playlist.id] = trackId

  return {
    currentPlaylistId: playlist.id,
    currentTrackId: trackId,
    isPlaying: trackId ? state.isPlaying : false,
    playlistLastTracks,
    lastAppliedRealmCode: realmCode
  }
}

export const useMusicStore = create<MusicStoreState>()((set, get) => {
  const fetchLibrary = async (showLoading: boolean): Promise<MusicLibrary | null> => {
    const api = getMusicApi()
    if (!api) {
      if (showLoading) set({ library: null, loading: false, error: null })
      return null
    }
    if (showLoading) set({ loading: true, error: null })
    try {
      const library = unwrapResult(await api.list())
      const state = get()
      const patch = reconcileSelection(state, library)
      set({ library, loading: false, error: null, ...patch })
      return library
    } catch (error) {
      set({ loading: false, error: describeArchiveError(error).message })
      return null
    }
  }

  const moveTrack = (direction: 1 | -1): void => {
    const state = get()
    const library = state.library
    if (!library || !state.currentPlaylistId) {
      set({ isPlaying: false })
      return
    }
    const tracks = getPlaylistTracks(library, state.currentPlaylistId)
    if (tracks.length === 0) {
      set({ currentTrackId: null, isPlaying: false })
      return
    }
    const currentIndex = state.currentTrackId
      ? tracks.findIndex((track) => track.id === state.currentTrackId)
      : -1
    const nextIndex =
      currentIndex < 0 ? 0 : (currentIndex + direction + tracks.length) % tracks.length
    const track = tracks[nextIndex]
    if (!track) return
    const playlistLastTracks = {
      ...state.playlistLastTracks,
      [state.currentPlaylistId]: track.id
    }
    set({ currentTrackId: track.id, playlistLastTracks })
    persistMusicSelection(state.currentPlaylistId, track.id)
  }

  return {
    library: null,
    loading: false,
    error: null,
    importing: false,
    currentPlaylistId: null,
    currentTrackId: null,
    isPlaying: false,
    hasStartedPlayback: false,
    activeRealmCode: null,
    lastAppliedRealmCode: null,
    playlistLastTracks: {},
    initializedVaultEpoch: null,

    loadLibrary: async () => {
      await fetchLibrary(true)
    },

    refreshLibrary: async () => {
      await fetchLibrary(false)
    },

    importAudio: async (playlistId) => {
      const api = getMusicApi()
      if (!api) {
        set({ error: '当前环境没有可用的音乐接口。' })
        return false
      }
      if (!get().library?.playlists.some((playlist) => playlist.id === playlistId)) {
        set({ error: '没有找到对应的歌单。' })
        return false
      }

      set({ importing: true, error: null })
      try {
        const picked = unwrapResult(await api.pickAudio())
        if (!picked.path) {
          set({ importing: false })
          return false
        }
        unwrapResult(await api.importAudio({ sourcePath: picked.path, playlistId }))
        const library = unwrapResult(await api.list())
        const state = get()
        const patch = reconcileSelection(state, library)
        set({ library, importing: false, error: null, ...patch })
        if (
          patch.currentPlaylistId !== state.currentPlaylistId ||
          patch.currentTrackId !== state.currentTrackId
        ) {
          persistMusicSelection(patch.currentPlaylistId, patch.currentTrackId)
        }
        return true
      } catch (error) {
        set({ importing: false, error: describeArchiveError(error).message })
        return false
      }
    },

    removeTrackFromPlaylist: async (playlistId, trackId) => {
      const api = getMusicApi()
      if (!api) {
        set({ error: '当前环境没有可用的音乐接口。' })
        return
      }
      try {
        unwrapResult(await api.removeTrackFromPlaylist({ playlistId, trackId }))
        const library = unwrapResult(await api.list())
        const state = get()
        const patch = reconcileSelection(state, library)
        set({ library, error: null, ...patch })
        if (
          patch.currentPlaylistId !== state.currentPlaylistId ||
          patch.currentTrackId !== state.currentTrackId
        ) {
          persistMusicSelection(patch.currentPlaylistId, patch.currentTrackId)
        }
      } catch (error) {
        set({ error: describeArchiveError(error).message })
      }
    },

    deleteTrack: async (trackId) => {
      const api = getMusicApi()
      if (!api) {
        set({ error: '当前环境没有可用的音乐接口。' })
        return
      }
      try {
        unwrapResult(await api.deleteTrack({ trackId }))
        const library = unwrapResult(await api.list())
        const state = get()
        const patch = reconcileSelection(state, library)
        set({ library, error: null, ...patch })
        if (
          patch.currentPlaylistId !== state.currentPlaylistId ||
          patch.currentTrackId !== state.currentTrackId
        ) {
          persistMusicSelection(patch.currentPlaylistId, patch.currentTrackId)
        }
      } catch (error) {
        set({ error: describeArchiveError(error).message })
      }
    },

    selectPlaylist: (playlistId) => {
      const state = get()
      const library = state.library
      if (!findPlaylist(library, playlistId)) {
        set({ currentPlaylistId: playlistId, currentTrackId: null, isPlaying: false })
        persistMusicSelection(playlistId, null)
        return
      }
      const tracks = getPlaylistTracks(library, playlistId)
      const remembered = state.playlistLastTracks[playlistId]
      const trackId =
        remembered && tracks.some((track) => track.id === remembered)
          ? remembered
          : (tracks[0]?.id ?? null)
      const playlistLastTracks = { ...state.playlistLastTracks }
      if (trackId) playlistLastTracks[playlistId] = trackId
      set({
        currentPlaylistId: playlistId,
        currentTrackId: trackId,
        isPlaying: trackId ? state.isPlaying : false,
        playlistLastTracks
      })
      persistMusicSelection(playlistId, trackId)
    },

    selectTrack: (playlistId, trackId) => {
      const state = get()
      const tracks = getPlaylistTracks(state.library, playlistId)
      const track = tracks.find((item) => item.id === trackId)
      if (!track) return
      set({
        currentPlaylistId: playlistId,
        currentTrackId: track.id,
        playlistLastTracks: { ...state.playlistLastTracks, [playlistId]: track.id }
      })
      persistMusicSelection(playlistId, track.id)
    },

    play: () => {
      const state = get()
      const library = state.library
      let playlistId = state.currentPlaylistId
      let trackId = state.currentTrackId

      if (library) {
        if (!findPlaylist(library, playlistId)) {
          const realms = useArchiveStore.getState().snapshot?.realms ?? []
          playlistId =
            (state.activeRealmCode
              ? resolvePlaylistForRealm(library, realms, state.activeRealmCode)?.id
              : null) ??
            library.playlists[0]?.id ??
            null
        }
        const tracks = getPlaylistTracks(library, playlistId)
        if (!trackId || !tracks.some((track) => track.id === trackId)) {
          const remembered = playlistId ? state.playlistLastTracks[playlistId] : null
          trackId =
            remembered && tracks.some((track) => track.id === remembered)
              ? remembered
              : (tracks[0]?.id ?? null)
        }
      }

      if (!playlistId || !trackId) {
        set({
          currentPlaylistId: playlistId,
          currentTrackId: trackId ?? null,
          isPlaying: false,
          error: null
        })
        return
      }

      const playlistLastTracks = { ...state.playlistLastTracks, [playlistId]: trackId }
      set({
        currentPlaylistId: playlistId,
        currentTrackId: trackId,
        isPlaying: true,
        hasStartedPlayback: true,
        playlistLastTracks,
        error: null
      })
      persistMusicSelection(playlistId, trackId)
    },

    pause: () => {
      set({ isPlaying: false })
    },

    togglePlay: () => {
      if (get().isPlaying) {
        get().pause()
      } else {
        get().play()
      }
    },

    next: () => {
      moveTrack(1)
    },

    prev: () => {
      moveTrack(-1)
    },

    handlePlaybackFailure: (message) => {
      set({
        isPlaying: false,
        error: message ?? '无法播放当前曲目，请检查音频文件格式或重新导入。'
      })
    },

    syncRealm: (realmCode) => {
      const current = get()
      if (current.activeRealmCode !== realmCode) {
        set({ activeRealmCode: realmCode })
      }
      const state = get()
      const library = state.library
      if (!library) return
      if (state.lastAppliedRealmCode === realmCode) return

      // 首次同步时优先保留从 app_settings 恢复的当前歌单/曲目；
      // 后续切换宇宙层时才强制切到该层对应歌单。
      if (
        state.lastAppliedRealmCode === null &&
        state.currentPlaylistId &&
        findPlaylist(library, state.currentPlaylistId)
      ) {
        set({ lastAppliedRealmCode: realmCode })
        return
      }

      const patch = applyRealmPlaylist(state, library, realmCode)
      set(patch)
      if (
        patch.currentPlaylistId !== state.currentPlaylistId ||
        patch.currentTrackId !== state.currentTrackId
      ) {
        persistMusicSelection(patch.currentPlaylistId, patch.currentTrackId)
      }
    },

    initializeFromVault: async (vaultEpoch, settings) => {
      if (get().initializedVaultEpoch === vaultEpoch) return
      set({
        initializedVaultEpoch: vaultEpoch,
        library: null,
        loading: true,
        error: null,
        importing: false,
        currentPlaylistId: settings.currentPlaylistId,
        currentTrackId: settings.currentTrackId,
        isPlaying: false,
        hasStartedPlayback: false,
        lastAppliedRealmCode: null,
        playlistLastTracks: {}
      })
      await get().loadLibrary()
    },

    resetForVault: () => {
      set({
        library: null,
        loading: false,
        error: null,
        importing: false,
        currentPlaylistId: null,
        currentTrackId: null,
        isPlaying: false,
        hasStartedPlayback: false,
        lastAppliedRealmCode: null,
        playlistLastTracks: {},
        initializedVaultEpoch: null
      })
    }
  }
})
