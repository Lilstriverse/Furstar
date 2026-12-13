import type { Realm } from '../../../../shared/contracts/realm'
import type { DatabaseHandle } from '../connection'
import { mapRealm, type RealmRow } from './mappers'

export function listRealms(db: DatabaseHandle): Realm[] {
  const rows = db
    .prepare('SELECT * FROM realms ORDER BY sort_order, code')
    .all() as unknown as RealmRow[]
  return rows.map(mapRealm)
}

export function getRealmById(db: DatabaseHandle, realmId: string): Realm | null {
  const row = db.prepare('SELECT * FROM realms WHERE id = ?').get(realmId) as RealmRow | undefined
  return row ? mapRealm(row) : null
}

export function getRealmByCode(db: DatabaseHandle, code: string): Realm | null {
  const row = db.prepare('SELECT * FROM realms WHERE code = ?').get(code) as RealmRow | undefined
  return row ? mapRealm(row) : null
}
