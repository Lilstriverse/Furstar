import { create } from 'zustand'
import { INITIAL_SCENE_CODE, type AppSettings, type SceneCode } from '@shared/contracts'
import type { AtlasViewMode, RealmDisplayMode } from './view-mode'

export interface AppToast {
  id: number
  text: string
  tone: 'info' | 'warning'
}

interface AppUiState {
  viewMode: AtlasViewMode
  /** 当前星图场景；由 A3 通过 onSceneChange 回传，外壳据此更新面包屑。 */
  atlasSceneCode: SceneCode
  realmMode: RealmDisplayMode
  musicMuted: boolean
  uiBrightness: number
  sceneBrightness: number
  musicVolume: number
  settingsHydrated: boolean
  inspectorCharacterId: string | null
  isCreateOpen: boolean
  searchOpen: boolean
  searchSeed: string
  toast: AppToast | null

  setViewMode: (mode: AtlasViewMode) => void
  setAtlasSceneCode: (code: SceneCode) => void
  toggleRealmMode: () => void
  toggleMusicMuted: () => void
  setUiBrightness: (value: number) => void
  setSceneBrightness: (value: number) => void
  setMusicVolume: (value: number) => void
  hydrateSettings: (settings: AppSettings) => void
  openInspector: (characterId: string) => void
  closeInspector: () => void
  openCreate: () => void
  closeCreate: () => void
  openSearch: (seed?: string) => void
  closeSearch: () => void
  pushToast: (text: string, tone?: AppToast['tone']) => void
  dismissToast: () => void
}

let toastSeed = 0

export const useAppUiStore = create<AppUiState>()((set) => ({
  viewMode: '3d',
  atlasSceneCode: INITIAL_SCENE_CODE,
  realmMode: 'real',
  musicMuted: true,
  uiBrightness: 100,
  sceneBrightness: 82,
  musicVolume: 60,
  settingsHydrated: false,
  inspectorCharacterId: null,
  isCreateOpen: false,
  searchOpen: false,
  searchSeed: '',
  toast: null,

  setViewMode: (mode) => set({ viewMode: mode }),
  setAtlasSceneCode: (code) =>
    set((state) => (state.atlasSceneCode === code ? state : { atlasSceneCode: code })),
  toggleRealmMode: () =>
    set((state) => ({ realmMode: state.realmMode === 'real' ? 'dark' : 'real' })),
  toggleMusicMuted: () => set((state) => ({ musicMuted: !state.musicMuted })),
  setUiBrightness: (value) => set({ uiBrightness: Math.round(value) }),
  setSceneBrightness: (value) => set({ sceneBrightness: Math.round(value) }),
  setMusicVolume: (value) => set({ musicVolume: Math.round(value) }),

  hydrateSettings: (settings) =>
    set((state) => {
      if (state.settingsHydrated) return state
      return {
        settingsHydrated: true,
        uiBrightness: settings.uiBrightness,
        sceneBrightness: settings.sceneBrightness,
        musicVolume: settings.musicVolume
      }
    }),

  openInspector: (characterId) => set({ inspectorCharacterId: characterId }),
  closeInspector: () => set({ inspectorCharacterId: null }),
  openCreate: () => set({ isCreateOpen: true, inspectorCharacterId: null }),
  closeCreate: () => set({ isCreateOpen: false }),
  openSearch: (seed = '') =>
    set({ searchOpen: true, searchSeed: seed, isCreateOpen: false, inspectorCharacterId: null }),
  closeSearch: () => set({ searchOpen: false }),

  pushToast: (text, tone = 'info') => {
    toastSeed += 1
    set({ toast: { id: toastSeed, text, tone } })
  },
  dismissToast: () => set({ toast: null })
}))
