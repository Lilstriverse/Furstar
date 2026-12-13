import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import Database from 'better-sqlite3'
import { VAULT_FORMAT_VERSION } from '../../../shared/contracts/constants'
import { ServiceError } from '../../errors'
import { checkIntegrity, type DatabaseHandle } from '../database/connection'
import { currentSchemaVersion } from '../database/migration-runner'

export interface SnapshotManifest {
  kind: 'database_snapshot'
  vaultId: string | null
  vaultFormatVersion: number
  schemaVersion: number
  createdAt: string
  checksum: string
  byteSize: number
  databaseFile: string
}

export interface SnapshotResult {
  databasePath: string
  manifestPath: string
  manifest: SnapshotManifest
}

function sha256File(path: string): string {
  return createHash('sha256').update(readFileSync(path)).digest('hex')
}

function timestampSlug(date: Date): string {
  return date.toISOString().replace(/[:.]/g, '-')
}

/** 使用 VACUUM INTO 生成一致性快照，避免直接复制写入中的 WAL 文件。 */
export function createDatabaseSnapshot(
  db: DatabaseHandle,
  backupDirectory: string,
  options: { label?: string; vaultId?: string | null } = {}
): SnapshotResult {
  if (db.inTransaction) {
    throw new ServiceError('BACKUP_FAILED', '不能在事务中创建数据库快照。')
  }
  mkdirSync(backupDirectory, { recursive: true })

  const now = new Date()
  const label = options.label ? `${options.label}-` : ''
  const databasePath = join(backupDirectory, `${label}${timestampSlug(now)}.sqlite3`)
  const manifestPath = `${databasePath}.manifest.json`

  try {
    db.prepare('VACUUM INTO ?').run(databasePath)
  } catch (error) {
    throw new ServiceError('BACKUP_FAILED', '数据库快照创建失败。', {
      reason: error instanceof Error ? error.message : 'unknown'
    })
  }

  const manifest: SnapshotManifest = {
    kind: 'database_snapshot',
    vaultId: options.vaultId ?? null,
    vaultFormatVersion: VAULT_FORMAT_VERSION,
    schemaVersion: currentSchemaVersion(db),
    createdAt: now.toISOString(),
    checksum: sha256File(databasePath),
    byteSize: statSync(databasePath).size,
    databaseFile: basename(databasePath)
  }
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8')

  return { databasePath, manifestPath, manifest }
}

export function verifySnapshot(databasePath: string, manifest: SnapshotManifest): void {
  const checksum = sha256File(databasePath)
  if (checksum !== manifest.checksum) {
    throw new ServiceError('RESTORE_FAILED', '备份校验值不一致。')
  }

  const db = new Database(databasePath, { readonly: true, fileMustExist: true })
  try {
    if (!checkIntegrity(db)) {
      throw new ServiceError('RESTORE_FAILED', '备份数据库完整性检查失败。')
    }
  } finally {
    db.close()
  }
}
