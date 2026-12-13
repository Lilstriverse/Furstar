import { randomUUID } from 'node:crypto'
import {
  copyFileSync,
  existsSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync
} from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
import type { BackupRun, BackupRunStatus } from '../../../shared/contracts/backup'
import type { BackupKind } from '../../../shared/contracts/constants'
import { VAULT_FORMAT_VERSION } from '../../../shared/contracts/constants'
import type { RestorePreview, RestoreResult } from '../../../shared/contracts/vault'
import { ServiceError } from '../../errors'
import { checkIntegrity, openDatabase } from '../database/connection'
import { currentSchemaVersion, runMigrations } from '../database/migration-runner'
import { ensureSearchIndexOnOpen } from '../database/repositories/search'
import { seedInitialData } from '../database/seed'
import type { VaultService } from '../vault/vault-service'
import { createDatabaseSnapshot, verifySnapshot, type SnapshotManifest } from './snapshot'
import { createFullExport, loadExportPackage, restoreExportMedia } from './export'
import {
  assertVaultAccessAllowed,
  ensureVaultLayout,
  isTestVaultPath,
  normalizeAbsolutePath
} from '../vault/paths'

interface BackupRunRow {
  id: string
  kind: string
  started_at: string
  completed_at: string | null
  status: string
  output_path: string | null
  error_code: string | null
  error_message: string | null
}

const snapshotManifestSchema = z.object({
  kind: z.literal('database_snapshot'),
  vaultId: z.string().nullable(),
  vaultFormatVersion: z.number().int().min(1).default(1),
  schemaVersion: z.number().int().min(0),
  createdAt: z.string().min(1),
  checksum: z.string().length(64),
  byteSize: z.number().int().min(0),
  databaseFile: z.string().min(1)
})

function mapRun(row: BackupRunRow): BackupRun {
  return {
    id: row.id,
    kind: row.kind as BackupKind,
    startedAt: row.started_at,
    completedAt: row.completed_at,
    status: row.status as BackupRunStatus,
    outputPath: row.output_path,
    errorCode: row.error_code,
    errorMessage: row.error_message
  }
}

function readSnapshotManifest(path: string): SnapshotManifest {
  let parsed: unknown
  try {
    parsed = JSON.parse(readFileSync(path, 'utf8')) as unknown
  } catch {
    throw new ServiceError('RESTORE_FAILED', '备份清单缺失或不是有效 JSON。')
  }
  const result = snapshotManifestSchema.safeParse(parsed)
  if (!result.success) {
    throw new ServiceError('RESTORE_FAILED', '备份清单格式无效。')
  }
  return result.data
}

interface BackupSource {
  kind: 'snapshot' | 'export'
  backupPath: string
  databasePath: string
  vaultId: string | null
  vaultFormatVersion: number
  schemaVersion: number
  createdAt: string
  byteSize: number
  fileCount: number
  warnings: string[]
  exportDirectory: string | null
}

export class BackupService {
  private readonly vault: VaultService
  private readonly appVersion: string

  constructor(vault: VaultService, options: { appVersion?: string } = {}) {
    this.vault = vault
    this.appVersion = options.appVersion ?? '1.0.0'
  }

  create(kind: BackupKind): BackupRun {
    if (kind === 'full_export') {
      return this.runBackup(kind, () => {
        const result = createFullExport(this.vault.database, this.vault.vaultLayout, {
          appVersion: this.appVersion,
          vaultId: this.vault.vaultManifest.vaultId,
          vaultName: this.vault.vaultManifest.name
        })
        return result.exportDirectory
      })
    }

    if (kind !== 'database_snapshot') {
      throw new ServiceError('BACKUP_FAILED', '不支持的备份类型。')
    }

    return this.runBackup(kind, () => {
      const snapshot = createDatabaseSnapshot(
        this.vault.database,
        this.vault.vaultLayout.backupsDatabase,
        {
          vaultId: this.vault.vaultManifest.vaultId
        }
      )
      return snapshot.databasePath
    })
  }

  list(): BackupRun[] {
    const rows = this.vault.database
      .prepare('SELECT * FROM backup_runs ORDER BY started_at DESC')
      .all() as unknown as BackupRunRow[]
    return rows.map(mapRun)
  }

  restorePreview(backupPathInput: string): RestorePreview {
    const source = this.loadBackup(backupPathInput)
    const warnings = [...source.warnings]
    if (source.schemaVersion > currentSchemaVersion(this.vault.database)) {
      warnings.push('备份数据库版本高于当前程序，恢复后可能需要升级程序。')
    }
    return {
      backupPath: source.backupPath,
      formatVersion: source.vaultFormatVersion,
      schemaVersion: source.schemaVersion,
      createdAt: source.createdAt,
      fileCount: source.fileCount,
      totalBytes: source.byteSize,
      warnings
    }
  }

  restore(backupPathInput: string, targetPathInput: string): RestoreResult {
    const source = this.loadBackup(backupPathInput)
    const targetRoot = assertVaultAccessAllowed(targetPathInput)

    if (existsSync(targetRoot) && readdirSync(targetRoot).length > 0) {
      throw new ServiceError('RESTORE_FAILED', '恢复目标目录必须不存在或为空。')
    }

    const currentRoot = this.vault.layoutOrNull?.root ?? null
    if (currentRoot && (targetRoot === currentRoot || targetRoot.startsWith(`${currentRoot}/`))) {
      throw new ServiceError('RESTORE_FAILED', '不能恢复到当前正在使用的资料库。')
    }

    const targetLayout = ensureVaultLayout(targetRoot)
    try {
      copyFileSync(source.databasePath, targetLayout.database)
      if (source.exportDirectory) {
        restoreExportMedia(source.exportDirectory, join(targetRoot, 'media'))
      }
    } catch {
      throw new ServiceError('RESTORE_FAILED', '无法复制备份内容到目标目录。')
    }

    const now = new Date().toISOString()
    writeFileSync(
      targetLayout.manifest,
      JSON.stringify(
        {
          vaultId: source.vaultId ?? randomUUID(),
          name: `恢复的资料库 ${now.slice(0, 10)}`,
          formatVersion: source.vaultFormatVersion,
          kind: isTestVaultPath(targetRoot) ? 'test' : 'user',
          createdAt: now
        },
        null,
        2
      ),
      'utf8'
    )

    const restoredDb = openDatabase(targetLayout.database)
    try {
      if (!checkIntegrity(restoredDb)) {
        throw new ServiceError('RESTORE_FAILED', '恢复后的数据库完整性检查失败。')
      }
      const schemaVersion = runMigrations(restoredDb)
      seedInitialData(restoredDb)
      ensureSearchIndexOnOpen(restoredDb)
      return { vaultPath: targetRoot, restoredAt: now, schemaVersion }
    } catch (error) {
      throw error instanceof ServiceError
        ? error
        : new ServiceError('RESTORE_FAILED', '恢复后的数据库无法使用。')
    } finally {
      if (restoredDb.open) restoredDb.close()
    }
  }

  private runBackup(kind: BackupKind, action: () => string): BackupRun {
    const db = this.vault.database
    const id = randomUUID()
    const startedAt = new Date().toISOString()

    db.prepare(
      `INSERT INTO backup_runs (
         id, kind, started_at, completed_at, status, output_path, error_code, error_message
       ) VALUES (?, ?, ?, NULL, 'running', NULL, NULL, NULL)`
    ).run(id, kind, startedAt)

    try {
      const outputPath = action()
      const completedAt = new Date().toISOString()
      db.prepare(
        `UPDATE backup_runs
         SET completed_at = ?, status = 'completed', output_path = ?
         WHERE id = ?`
      ).run(completedAt, outputPath, id)
      return {
        id,
        kind,
        startedAt,
        completedAt,
        status: 'completed',
        outputPath,
        errorCode: null,
        errorMessage: null
      }
    } catch (error) {
      const completedAt = new Date().toISOString()
      const serviceError = error instanceof ServiceError ? error : new ServiceError('BACKUP_FAILED')
      db.prepare(
        `UPDATE backup_runs
         SET completed_at = ?, status = 'failed', error_code = ?, error_message = ?
         WHERE id = ?`
      ).run(completedAt, serviceError.code, serviceError.message, id)
      throw serviceError
    }
  }

  /** 同时接受快照文件与导出目录；导出目录会校验 manifest 与 checksums。 */
  private loadBackup(input: string): BackupSource {
    const sourcePath = normalizeAbsolutePath(input)
    if (!existsSync(sourcePath)) {
      throw new ServiceError('RESTORE_FAILED', '没有找到备份文件或导出目录。')
    }

    if (statSync(sourcePath).isDirectory()) {
      const loaded = loadExportPackage(sourcePath)
      if (loaded.manifest.formatVersion > VAULT_FORMAT_VERSION) {
        throw new ServiceError('RESTORE_FAILED', '导出包的资料库格式版本高于当前程序。')
      }
      return {
        kind: 'export',
        backupPath: sourcePath,
        databasePath: loaded.databasePath,
        vaultId: loaded.manifest.vaultId,
        vaultFormatVersion: loaded.manifest.formatVersion,
        schemaVersion: loaded.manifest.schemaVersion,
        createdAt: loaded.manifest.createdAt,
        byteSize: loaded.totalBytes,
        fileCount: loaded.fileCount,
        warnings: loaded.warnings,
        exportDirectory: sourcePath
      }
    }

    const snapshot = this.loadSnapshot(sourcePath)
    return {
      kind: 'snapshot',
      backupPath: sourcePath,
      databasePath: snapshot.databasePath,
      vaultId: snapshot.manifest.vaultId,
      vaultFormatVersion: snapshot.manifest.vaultFormatVersion,
      schemaVersion: snapshot.manifest.schemaVersion,
      createdAt: snapshot.manifest.createdAt,
      byteSize: snapshot.manifest.byteSize,
      fileCount: 1,
      warnings: [],
      exportDirectory: null
    }
  }

  private loadSnapshot(input: string): {
    databasePath: string
    manifest: SnapshotManifest
  } {
    const databasePath = normalizeAbsolutePath(input)
    if (!existsSync(databasePath)) {
      throw new ServiceError('RESTORE_FAILED', '没有找到备份数据库。')
    }
    const manifestPath = `${databasePath}.manifest.json`
    if (!existsSync(manifestPath)) {
      throw new ServiceError('RESTORE_FAILED', '没有找到备份清单。')
    }
    const manifest = readSnapshotManifest(manifestPath)
    if (manifest.vaultFormatVersion > VAULT_FORMAT_VERSION) {
      throw new ServiceError('RESTORE_FAILED', '备份的资料库格式版本高于当前程序。')
    }
    verifySnapshot(databasePath, manifest)
    return { databasePath, manifest }
  }
}
