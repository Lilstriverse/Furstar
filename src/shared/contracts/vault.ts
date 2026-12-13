export interface VaultStatus {
  vaultPath: string
  vaultId: string
  formatVersion: number
  schemaVersion: number | null
  open: boolean
  readOnly: boolean
  lastOpenedAt: string | null
}

export interface PickDirectoryResult {
  /** 用户取消时为 null。 */
  path: string | null
}

export interface ExportResult {
  exportPath: string
  createdAt: string
  byteSize: number
  fileCount: number
  manifestPath: string
}

export interface RestorePreview {
  backupPath: string
  formatVersion: number
  schemaVersion: number | null
  createdAt: string
  fileCount: number
  totalBytes: number
  warnings: string[]
}

export interface RestoreResult {
  vaultPath: string
  restoredAt: string
  schemaVersion: number | null
}
