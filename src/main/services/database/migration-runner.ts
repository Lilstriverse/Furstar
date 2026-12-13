import { createHash } from 'node:crypto'
import { ServiceError } from '../../errors'
import type { DatabaseHandle } from './connection'
import { migration0001 } from './migrations/0001-initial'
import { migration0002 } from './migrations/0002-search-index'

export interface Migration {
  version: number
  name: string
  sql: string
}

export interface MigrationOptions {
  /** 仅当已有 schema 且存在待执行迁移时调用，用于强制快照备份。 */
  beforeUpgrade?: (fromVersion: number) => void
}

export const MIGRATIONS: readonly Migration[] = [migration0001, migration0002]

function checksum(sql: string): string {
  return createHash('sha256').update(sql).digest('hex')
}

export function ensureMigrationTable(db: DatabaseHandle): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      checksum TEXT NOT NULL,
      applied_at TEXT NOT NULL
    )
  `)
}

export function currentSchemaVersion(db: DatabaseHandle): number {
  ensureMigrationTable(db)
  const row = db.prepare('SELECT MAX(version) AS version FROM schema_migrations').get() as
    { version: number | null } | undefined
  return row?.version ?? 0
}

export function runMigrations(
  db: DatabaseHandle,
  migrations: readonly Migration[] = MIGRATIONS,
  options: MigrationOptions = {}
): number {
  ensureMigrationTable(db)

  const ordered = [...migrations].sort((left, right) => left.version - right.version)
  const seen = new Set<number>()
  for (const migration of ordered) {
    if (seen.has(migration.version)) {
      throw new ServiceError('DATABASE_ERROR', `迁移版本重复：${migration.version}`)
    }
    seen.add(migration.version)
  }

  const applied = new Map<number, string>()
  const rows = db.prepare('SELECT version, checksum FROM schema_migrations').all() as {
    version: number
    checksum: string
  }[]
  for (const row of rows) applied.set(row.version, row.checksum)

  const current = currentSchemaVersion(db)
  const pending = ordered.filter((migration) => migration.version > current)
  if (pending.length === 0) return current

  for (const migration of ordered) {
    const recorded = applied.get(migration.version)
    if (recorded && recorded !== checksum(migration.sql)) {
      throw new ServiceError(
        'MIGRATION_REQUIRED',
        `数据库迁移 ${migration.version} 与代码校验不一致，请先恢复备份。`
      )
    }
  }

  if (current > 0) {
    options.beforeUpgrade?.(current)
  }

  const insert = db.prepare(
    'INSERT INTO schema_migrations (version, name, checksum, applied_at) VALUES (?, ?, ?, ?)'
  )

  for (const migration of pending) {
    try {
      db.transaction(() => {
        db.exec(migration.sql)
        insert.run(
          migration.version,
          migration.name,
          checksum(migration.sql),
          new Date().toISOString()
        )
      })()
    } catch (error) {
      throw new ServiceError('DATABASE_ERROR', `数据库迁移 ${migration.version} 失败`, {
        version: migration.version,
        reason: error instanceof Error ? error.message : 'unknown'
      })
    }
  }

  return currentSchemaVersion(db)
}
