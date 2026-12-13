import type {
  BackupKind,
  BackupRun,
  MediaAsset,
  MediaVariant,
  PickDirectoryInput,
  PickImageInput,
  RestorePreview,
  RestoreResult,
  SearchQueryInput,
  SearchResponse,
  VaultStatus
} from '@shared/contracts'
import { requireFurstarApi, unwrapResult } from './furstar-client'

/** 资料库、搜索、备份与媒体的一次性调用封装；全部走 ApiResult 信封。 */
export async function pickDirectory(mode: PickDirectoryInput['mode']): Promise<string | null> {
  const api = requireFurstarApi()
  const result = unwrapResult(await api.vault.pickDirectory({ mode }))
  return result.path
}

export async function openVault(vaultPath: string): Promise<VaultStatus> {
  const api = requireFurstarApi()
  return unwrapResult(await api.vault.open({ vaultPath }))
}

export async function createVault(vaultPath: string, displayName?: string): Promise<VaultStatus> {
  const api = requireFurstarApi()
  return unwrapResult(await api.vault.create({ vaultPath, displayName }))
}

export async function searchArchive(input: SearchQueryInput): Promise<SearchResponse> {
  const api = requireFurstarApi()
  return unwrapResult(await api.search.query(input))
}

export async function createBackup(kind: BackupKind): Promise<BackupRun> {
  const api = requireFurstarApi()
  return unwrapResult(await api.backup.create({ kind }))
}

export async function listBackups(): Promise<BackupRun[]> {
  const api = requireFurstarApi()
  return unwrapResult(await api.backup.list())
}

export async function previewRestore(backupPath: string): Promise<RestorePreview> {
  const api = requireFurstarApi()
  return unwrapResult(await api.backup.restorePreview({ backupPath }))
}

export async function restoreBackup(
  backupPath: string,
  targetPath: string
): Promise<RestoreResult> {
  const api = requireFurstarApi()
  return unwrapResult(await api.backup.restore({ backupPath, targetPath }))
}

/** 选择图片并导入资料库；用户取消返回 null。 */
export async function pickAndImportImage(
  purpose: PickImageInput['purpose']
): Promise<MediaAsset | null> {
  const api = requireFurstarApi()
  const picked = unwrapResult(await api.media.pickImage({ purpose }))
  if (!picked.path) return null

  const imported = unwrapResult(await api.media.importImage({ sourcePath: picked.path }))
  return imported.asset
}

/** 同步构造受控协议 URL；无媒体或没有 IPC 时返回 null。 */
export function mediaUrl(mediaId: string | null | undefined, variant: MediaVariant): string | null {
  if (!mediaId) return null
  const api = typeof window !== 'undefined' ? window.furstar : undefined
  if (!api?.media?.url) return null
  return api.media.url(mediaId, variant)
}
