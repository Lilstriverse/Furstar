import { randomUUID } from 'node:crypto'
import { existsSync, readdirSync, writeFileSync } from 'node:fs'
import { VAULT_FORMAT_VERSION } from '../../../shared/contracts/constants'
import type { VaultStatus } from '../../../shared/contracts/vault'
import { ServiceError } from '../../errors'
import { createDatabaseSnapshot } from '../backup/snapshot'
import { checkIntegrity, openDatabase, type DatabaseHandle } from '../database/connection'
import { runMigrations, type Migration } from '../database/migration-runner'
import { seedInitialData } from '../database/seed'
import { readVaultManifest, type VaultManifest } from './manifest'
import {
  ensureVaultLayout,
  isPackagedMode,
  isTestVaultPath,
  normalizeVaultPath,
  type VaultLayout
} from './paths'
import { ensureSearchIndexOnOpen } from '../database/repositories/search'

export interface VaultServiceOptions {
  migrations?: readonly Migration[]
  createDailySnapshot?: boolean
}

function writeManifest(path: string, manifest: VaultManifest): void {
  writeFileSync(path, JSON.stringify(manifest, null, 2), 'utf8')
}

export class VaultService {
  private db: DatabaseHandle | null = null
  private layout: VaultLayout | null = null
  private manifest: VaultManifest | null = null
  private schemaVersion: number | null = null
  private openedAt: string | null = null
  private readonly options: VaultServiceOptions

  constructor(options: VaultServiceOptions = {}) {
    this.options = { createDailySnapshot: true, ...options }
  }

  open(inputPath: string): VaultStatus {
    const root = normalizeVaultPath(inputPath)
    const layout = ensureVaultLayout(root)
    const manifest = readVaultManifest(layout.manifest)
    if (!isPackagedMode() && manifest.kind !== 'test') {
      throw new ServiceError('VAULT_PROTECTED')
    }

    this.close()

    const db = openDatabase(layout.database)
    try {
      if (!checkIntegrity(db)) {
        throw new ServiceError('VAULT_INVALID', '资料库数据库完整性检查失败。')
      }

      const schemaVersion = runMigrations(db, this.options.migrations, {
        beforeUpgrade: () => {
          createDatabaseSnapshot(db, layout.backupsDatabase, {
            label: 'pre-migration',
            vaultId: manifest.vaultId
          })
        }
      })
      seedInitialData(db)

      const now = new Date().toISOString()
      db.prepare('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)').run(
        'vault_id',
        manifest.vaultId
      )
      db.prepare('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)').run(
        'vault_format_version',
        String(manifest.formatVersion)
      )
      db.prepare('INSERT OR REPLACE INTO app_meta (key, value) VALUES (?, ?)').run(
        'last_opened_at',
        now
      )

      this.db = db
      this.layout = layout
      this.manifest = manifest
      this.schemaVersion = schemaVersion
      this.openedAt = now

      ensureSearchIndexOnOpen(db)

      if (this.options.createDailySnapshot) {
        this.maybeCreateDailySnapshot()
      }

      return this.status()
    } catch (error) {
      db.close()
      throw error
    }
  }

  create(inputPath: string, displayName?: string): VaultStatus {
    const root = normalizeVaultPath(inputPath)
    if (existsSync(root) && readdirSync(root).length > 0) {
      throw new ServiceError('CONFLICT', '目标目录已存在且不为空。')
    }

    const layout = ensureVaultLayout(root)
    if (existsSync(layout.manifest)) {
      throw new ServiceError('CONFLICT', '这个目录已经是一个资料库。')
    }

    const now = new Date().toISOString()
    const manifest: VaultManifest = {
      vaultId: randomUUID(),
      name: displayName?.trim() || 'Furstar 资料库',
      formatVersion: VAULT_FORMAT_VERSION,
      kind: isTestVaultPath(root) ? 'test' : 'user',
      createdAt: now
    }
    writeManifest(layout.manifest, manifest)

    return this.open(root)
  }

  status(): VaultStatus {
    if (!this.db || !this.layout || !this.manifest) {
      return {
        vaultPath: '',
        vaultId: '',
        formatVersion: 0,
        schemaVersion: null,
        open: false,
        readOnly: false,
        lastOpenedAt: null
      }
    }

    return {
      vaultPath: this.layout.root,
      vaultId: this.manifest.vaultId,
      formatVersion: this.manifest.formatVersion,
      schemaVersion: this.schemaVersion,
      open: this.db.open,
      readOnly: this.db.readonly,
      lastOpenedAt: this.openedAt
    }
  }

  get database(): DatabaseHandle {
    if (!this.db) throw new ServiceError('VAULT_NOT_FOUND')
    return this.db
  }

  /** 协议处理等只读场景使用；未打开时返回 null，不抛异常。 */
  get databaseOrNull(): DatabaseHandle | null {
    return this.db
  }

  /** 协议处理等只读场景使用；未打开时返回 null，不抛异常。 */
  get layoutOrNull(): VaultLayout | null {
    return this.layout
  }

  get isOpen(): boolean {
    return Boolean(this.db?.open && this.layout && this.manifest)
  }

  get vaultLayout(): VaultLayout {
    if (!this.layout) throw new ServiceError('VAULT_NOT_FOUND')
    return this.layout
  }

  get vaultManifest(): VaultManifest {
    if (!this.manifest) throw new ServiceError('VAULT_NOT_FOUND')
    return this.manifest
  }

  close(): void {
    if (this.db?.open) this.db.close()
    this.db = null
    this.layout = null
    this.manifest = null
    this.schemaVersion = null
    this.openedAt = null
  }

  private maybeCreateDailySnapshot(): void {
    if (!this.db || !this.layout || !this.manifest) return
    const day = new Date().toISOString().slice(0, 10)
    const prefix = `daily-${day}`
    const existing = readdirSync(this.layout.backupsDatabase).some((name) =>
      name.startsWith(prefix)
    )
    if (existing) return

    try {
      const snapshot = createDatabaseSnapshot(this.db, this.layout.backupsDatabase, {
        label: prefix,
        vaultId: this.manifest.vaultId
      })
      const now = new Date().toISOString()
      this.db
        .prepare(
          `INSERT INTO backup_runs (
             id, kind, started_at, completed_at, status, output_path, error_code, error_message
           ) VALUES (?, 'database_snapshot', ?, ?, 'completed', ?, NULL, NULL)`
        )
        .run(randomUUID(), now, now, snapshot.databasePath)
    } catch (error) {
      console.warn('[furstar] 每日快照失败', error)
    }
  }
}
