import Database, { type Database as SqliteDatabase } from 'better-sqlite3'

export type DatabaseHandle = SqliteDatabase

/** 单连接、WAL、外键、有限 busy timeout；所有业务写入必须使用 transaction。 */
export function openDatabase(filename: string, options?: { readonly?: boolean }): DatabaseHandle {
  const db = new Database(filename, {
    readonly: options?.readonly ?? false,
    fileMustExist: options?.readonly ?? false
  })
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')
  db.pragma('synchronous = NORMAL')
  db.pragma('busy_timeout = 5000')
  return db
}

export function checkIntegrity(db: DatabaseHandle): boolean {
  const result = db.pragma('integrity_check', { simple: true })
  return result === 'ok'
}
