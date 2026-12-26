import { create } from 'zustand'
import {
  INITIAL_SCENE_CODE,
  SCENE_CODES,
  type AppSettings,
  type PlacementCoordinateInput,
  type RealmCode,
  type SceneCode
} from '@shared/contracts'
import { isFourDSceneCode } from './scene-display'
import type { AtlasViewMode, RealmDisplayMode } from './view-mode'
import { requestWindowFullscreen } from './window-fullscreen'

export interface AppToast {
  id: number
  text: string
  tone: 'info' | 'warning'
}

export interface CreateTarget {
  realmId: string
  realmCode: RealmCode
  placeId: string
  placeCode: string
  placeName: string
  coordinate: PlacementCoordinateInput
  sceneCode: SceneCode
}

export interface PlacementModeOptions {
  preferredPlaceId?: string
  preferredPlaceCode?: string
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
  atlasImmersive: boolean
  placementMode: {
    preferredPlaceId?: string
    preferredPlaceCode?: string
  } | null
  createTarget: CreateTarget | null
  /** 进入沉浸模式前的场景状态，用于退出时恢复，不跳转页面。 */
  atlasImmersiveReturn: {
    viewMode: AtlasViewMode
    atlasSceneCode: SceneCode
    realmMode: RealmDisplayMode
  } | null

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
  beginPlacementMode: (options?: PlacementModeOptions) => void
  cancelPlacementMode: () => void
  openCreateWithTarget: (target: CreateTarget) => void
  reopenPlacementFromOverlay: () => void
  openSearch: (seed?: string) => void
  closeSearch: () => void
  enterAtlasImmersive: () => void
  exitAtlasImmersive: () => void
  pushToast: (text: string, tone?: AppToast['tone']) => void
  dismissToast: () => void
}

let toastSeed = 0

export const useAppUiStore = create<AppUiState>()((set, get) => ({
  viewMode: '3d',
  atlasSceneCode: INITIAL_SCENE_CODE,
  realmMode: 'real',
  musicMuted: false,
  uiBrightness: 100,
  sceneBrightness: 82,
  musicVolume: 60,
  settingsHydrated: false,
  inspectorCharacterId: null,
  isCreateOpen: false,
  searchOpen: false,
  searchSeed: '',
  toast: null,
  atlasImmersive: false,
  placementMode: null,
  createTarget: null,
  atlasImmersiveReturn: null,

  setViewMode: (mode) => set({ viewMode: mode }),
  setAtlasSceneCode: (code) =>
    set((state) => (state.atlasSceneCode === code ? state : { atlasSceneCode: code })),
  toggleRealmMode: () =>
    set((state) => {
      if (isFourDSceneCode(state.atlasSceneCode)) return state
      return { realmMode: state.realmMode === 'real' ? 'dark' : 'real' }
    }),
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
  openCreate: () => get().beginPlacementMode(),
  closeCreate: () =>
    set({
      isCreateOpen: false,
      createTarget: null,
      placementMode: null
    }),
  beginPlacementMode: (options) => {
    const state = get()
    const sceneCode = isFourDSceneCode(state.atlasSceneCode)
      ? SCENE_CODES.fourDOverview3D
      : state.atlasSceneCode === SCENE_CODES.realEarth3D
        ? SCENE_CODES.realEarth3D
        : SCENE_CODES.realSolarSystem3D
    set({
      atlasSceneCode: sceneCode,
      viewMode: '3d',
      inspectorCharacterId: null,
      isCreateOpen: false,
      createTarget: null,
      searchOpen: false,
      searchSeed: '',
      placementMode: {
        ...(options?.preferredPlaceId ? { preferredPlaceId: options.preferredPlaceId } : {}),
        ...(options?.preferredPlaceCode ? { preferredPlaceCode: options.preferredPlaceCode } : {})
      }
    })
  },
  cancelPlacementMode: () => set({ placementMode: null }),
  openCreateWithTarget: (target) =>
    set({
      createTarget: target,
      placementMode: null,
      isCreateOpen: true,
      inspectorCharacterId: null,
      searchOpen: false,
      searchSeed: ''
    }),
  reopenPlacementFromOverlay: () => {
    const state = get()
    const target = state.createTarget
    if (!target) {
      set({ createTarget: null, isCreateOpen: false })
      get().beginPlacementMode()
      return
    }
    const sceneCode = isFourDSceneCode(target.sceneCode)
      ? SCENE_CODES.fourDOverview3D
      : target.sceneCode === SCENE_CODES.realEarth3D
        ? SCENE_CODES.realEarth3D
        : target.sceneCode
    set({
      createTarget: null,
      isCreateOpen: false,
      searchOpen: false,
      searchSeed: '',
      inspectorCharacterId: null,
      atlasSceneCode: sceneCode,
      viewMode: '3d',
      placementMode: {
        ...(target.placeId ? { preferredPlaceId: target.placeId } : {}),
        ...(target.placeCode ? { preferredPlaceCode: target.placeCode } : {})
      }
    })
  },
  openSearch: (seed = '') =>
    set({ searchOpen: true, searchSeed: seed, isCreateOpen: false, inspectorCharacterId: null }),
  closeSearch: () => set({ searchOpen: false }),

  enterAtlasImmersive: () => {
    const state = get()
    if (state.atlasImmersive) return
    set({
      atlasImmersive: true,
      atlasImmersiveReturn: {
        viewMode: state.viewMode,
        atlasSceneCode: state.atlasSceneCode,
        realmMode: state.realmMode
      },
      inspectorCharacterId: null,
      isCreateOpen: false,
      createTarget: null,
      placementMode: null,
      searchOpen: false,
      searchSeed: ''
    })
    requestWindowFullscreen(true)
  },

  exitAtlasImmersive: () => {
    const state = get()
    if (!state.atlasImmersive) return
    const restore = state.atlasImmersiveReturn
    set({
      atlasImmersive: false,
      atlasImmersiveReturn: null,
      ...(restore ?? {})
    })
    requestWindowFullscreen(false)
  },

  pushToast: (text, tone = 'info') => {
    toastSeed += 1
    set({ toast: { id: toastSeed, text, tone } })
  },
  dismissToast: () => set({ toast: null })
}))
