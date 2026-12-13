import { create, type StoreApi, type UseBoundStore } from 'zustand'
import type {
  AppInfo,
  CharacterDetail,
  CharacterSummary,
  CreateCharacterInput,
  SetPlacementInput,
  UpdateCharacterInput,
  VaultStatus
} from '@shared/contracts'
import type { ArchiveAdapter, ArchiveSnapshot, ProfilePatch, SettingsPatch } from './archive-types'
import {
  ArchiveError,
  describeArchiveError,
  getFurstarApi,
  hasDataApi,
  toArchiveError,
  unwrapResult
} from './ipc/furstar-client'
import { createVault, openVault } from './ipc/furstar-services'
import { ipcArchiveAdapter } from './ipc/ipc-archive-adapter'
import { mockArchiveAdapter } from './mock/mock-archive-adapter'

/**
 * `idle`           — 尚未启动
 * `checking-vault` — 正在读取 app.info / vault.status
 * `vault-closed`   — 没有打开资料库，必须显示 Vault Gate
 * `loading`        — 资料库已打开，正在加载快照
 * `ready`          — 快照可用
 * `error`          — 启动或加载失败
 */
export type ArchiveStatus =
  'idle' | 'checking-vault' | 'vault-closed' | 'loading' | 'ready' | 'error'

export type ArchiveDataSource = 'ipc' | 'mock'

interface ArchiveStoreState {
  status: ArchiveStatus
  error: ArchiveError | null
  appInfo: AppInfo | null
  vaultStatus: VaultStatus | null
  snapshot: ArchiveSnapshot | null
  dataSource: ArchiveDataSource
  /** 资料库切换计数：变化时强制丢弃旧图片缓存。 */
  vaultEpoch: number

  boot: () => Promise<void>
  refresh: () => Promise<void>
  openVault: (vaultPath: string) => Promise<void>
  createVault: (vaultPath: string, displayName?: string) => Promise<void>
  reloadAfterVaultChange: (vaultStatus: VaultStatus) => Promise<void>

  createCharacter: (input: CreateCharacterInput) => Promise<CharacterSummary>
  updateCharacter: (input: UpdateCharacterInput) => Promise<CharacterDetail>
  moveCharacter: (input: SetPlacementInput) => Promise<CharacterDetail>
  updateProfile: (patch: ProfilePatch) => Promise<void>
  updateSettings: (patch: SettingsPatch) => Promise<void>
}

function resolveAdapter(): ArchiveAdapter {
  return hasDataApi() ? ipcArchiveAdapter : mockArchiveAdapter
}

function initialDataSource(): ArchiveDataSource {
  return hasDataApi() ? 'ipc' : 'mock'
}

export type ArchiveStore = UseBoundStore<StoreApi<ArchiveStoreState>>

export function createArchiveStore(adapterOverride?: ArchiveAdapter): ArchiveStore {
  const adapter = (): ArchiveAdapter => adapterOverride ?? resolveAdapter()

  return create<ArchiveStoreState>()((set, get) => ({
    status: 'idle',
    error: null,
    appInfo: null,
    vaultStatus: null,
    snapshot: null,
    dataSource: initialDataSource(),
    vaultEpoch: 0,

    boot: async () => {
      set({ status: 'checking-vault', error: null })

      // 没有真实 IPC 数据面（jsdom 单元测试 / 离线演示）时退回 mock adapter。
      if (!adapterOverride && !hasDataApi()) {
        try {
          const snapshot = await mockArchiveAdapter.loadSnapshot()
          set({
            status: 'ready',
            snapshot,
            dataSource: 'mock',
            appInfo: null,
            vaultStatus: null
          })
        } catch (error) {
          set({ status: 'error', error: toArchiveError(error), snapshot: null })
        }
        return
      }

      const api = getFurstarApi()
      if (!api) {
        set({
          status: 'error',
          error: new ArchiveError('INTERNAL', '当前环境没有可用的资料库接口。'),
          snapshot: null
        })
        return
      }

      try {
        const appInfo = unwrapResult(await api.app.info())
        const vaultStatus = unwrapResult(await api.vault.status())
        set({ appInfo, vaultStatus, dataSource: 'ipc' })

        if (!vaultStatus.open) {
          set({ status: 'vault-closed', snapshot: null })
          return
        }

        set({ status: 'loading' })
        const snapshot = await adapter().loadSnapshot()
        set({ status: 'ready', snapshot })
      } catch (error) {
        set({ status: 'error', error: toArchiveError(error), snapshot: null })
      }
    },

    refresh: async () => {
      try {
        const snapshot = await adapter().loadSnapshot()
        set({ snapshot, status: 'ready', error: null })
      } catch (error) {
        set({ status: 'error', error: toArchiveError(error) })
        throw error
      }
    },

    openVault: async (vaultPath) => {
      set({ status: 'loading', error: null, snapshot: null })
      try {
        const vaultStatus = await openVault(vaultPath)
        await get().reloadAfterVaultChange(vaultStatus)
      } catch (error) {
        // 打开失败（含资料库被拒绝）：回到 Gate，并显示中文错误码。
        set({ status: 'vault-closed', error: toArchiveError(error), snapshot: null })
        throw error
      }
    },

    createVault: async (vaultPath, displayName) => {
      set({ status: 'loading', error: null, snapshot: null })
      try {
        const vaultStatus = await createVault(vaultPath, displayName)
        await get().reloadAfterVaultChange(vaultStatus)
      } catch (error) {
        set({ status: 'vault-closed', error: toArchiveError(error), snapshot: null })
        throw error
      }
    },

    reloadAfterVaultChange: async (vaultStatus) => {
      // 切换资料库：先清空旧快照，再换 epoch 丢弃旧图片缓存，最后重新加载。
      set((state) => ({
        vaultStatus,
        dataSource: 'ipc',
        vaultEpoch: state.vaultEpoch + 1,
        snapshot: null,
        status: 'loading',
        error: null
      }))
      const snapshot = await adapter().loadSnapshot()
      set({ snapshot, status: 'ready' })
    },

    createCharacter: async (input) => {
      const summary = await adapter().createCharacter(input)
      await get().refresh()
      return summary
    },

    updateCharacter: async (input) => {
      const detail = await adapter().updateCharacter(input)
      await get().refresh()
      return detail
    },

    moveCharacter: async (input) => {
      const detail = await adapter().setPlacement(input)
      await get().refresh()
      return detail
    },

    updateProfile: async (patch) => {
      await adapter().updateProfile(patch)
      await get().refresh()
    },

    updateSettings: async (patch) => {
      await adapter().updateSettings(patch)
      await get().refresh()
    }
  }))
}

export const useArchiveStore = createArchiveStore()

/** 便于界面显示：把异常转成中文消息 + 错误码。 */
export function archiveErrorView(error: unknown): { message: string; code: string } {
  return describeArchiveError(error)
}
