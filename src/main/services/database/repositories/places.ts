import { randomUUID } from 'node:crypto'
import type { CreatePlaceInput, UpdatePlaceInput } from '../../../../shared/contracts/inputs'
import type { Place, PlaceNode } from '../../../../shared/contracts/place'
import { ServiceError } from '../../../errors'
import type { DatabaseHandle } from '../connection'
import { buildPlaceTree, mapPlace, type PlaceRow } from './mappers'
import { getRealmById } from './realms'
import { upsertPlaceSearchDocument } from './search'

export function listPlacesByRealm(db: DatabaseHandle, realmId: string): Place[] {
  const rows = db
    .prepare(
      'SELECT * FROM places WHERE realm_id = ? AND deleted_at IS NULL ORDER BY sort_order, name'
    )
    .all(realmId) as unknown as PlaceRow[]
  return rows.map(mapPlace)
}

/** 暗宇宙复用现实地点；四维宇宙只用自己的地点。 */
export function resolvePlaceRealmId(db: DatabaseHandle, realmId: string): string {
  const realm = getRealmById(db, realmId)
  if (!realm) throw new ServiceError('NOT_FOUND', '没有找到对应的宇宙层。')
  if (realm.mode === 'mirror_overlay') {
    return realm.baseRealmId ?? realm.id
  }
  return realm.id
}

export function listPlaceTree(db: DatabaseHandle, realmId: string): PlaceNode[] {
  const sourceRealmId = resolvePlaceRealmId(db, realmId)
  return buildPlaceTree(listPlacesByRealm(db, sourceRealmId))
}

export function getPlaceById(db: DatabaseHandle, placeId: string): Place | null {
  const row = db
    .prepare('SELECT * FROM places WHERE id = ? AND deleted_at IS NULL')
    .get(placeId) as PlaceRow | undefined
  return row ? mapPlace(row) : null
}

export function getRequiredPlace(db: DatabaseHandle, placeId: string): Place {
  const place = getPlaceById(db, placeId)
  if (!place) throw new ServiceError('NOT_FOUND', '没有找到对应的地点。')
  return place
}

export function createPlace(db: DatabaseHandle, input: CreatePlaceInput): Place {
  const realm = getRealmById(db, input.realmId)
  if (!realm) throw new ServiceError('NOT_FOUND', '没有找到对应的宇宙层。')
  if (realm.mode === 'mirror_overlay') {
    throw new ServiceError('PLACE_NOT_ALLOWED', '暗宇宙复用现实地点，不能新增专属地点。')
  }

  if (input.parentId) {
    const parent = getPlaceById(db, input.parentId)
    if (!parent || parent.realmId !== input.realmId) {
      throw new ServiceError('VALIDATION_FAILED', '上级地点必须属于同一个宇宙层。')
    }
  }

  const duplicate = db
    .prepare('SELECT id FROM places WHERE realm_id = ? AND code = ?')
    .get(input.realmId, input.code) as { id: string } | undefined
  if (duplicate) {
    throw new ServiceError('CONFLICT', '这个地点代码已经存在。')
  }

  const id = randomUUID()
  const now = new Date().toISOString()
  db.prepare(
    `INSERT INTO places (
       id, realm_id, parent_id, code, name, name_en, place_type, description,
       allow_character_creation, max_active_characters, display_color, map_config_json,
       sort_order, created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '{}', ?, ?, ?)`
  ).run(
    id,
    input.realmId,
    input.parentId ?? null,
    input.code,
    input.name,
    input.nameEn ?? null,
    input.placeType,
    input.description,
    input.allowCharacterCreation ? 1 : 0,
    input.maxActiveCharacters ?? null,
    input.displayColor ?? null,
    input.sortOrder,
    now,
    now
  )

  upsertPlaceSearchDocument(db, id)
  return getRequiredPlace(db, id)
}

export function updatePlace(db: DatabaseHandle, input: UpdatePlaceInput): Place {
  getRequiredPlace(db, input.placeId)
  const assignments: string[] = []
  const values: unknown[] = []
  const patch = input.patch

  if (patch.name !== undefined) {
    assignments.push('name = ?')
    values.push(patch.name)
  }
  if (patch.nameEn !== undefined) {
    assignments.push('name_en = ?')
    values.push(patch.nameEn)
  }
  if (patch.description !== undefined) {
    assignments.push('description = ?')
    values.push(patch.description)
  }
  if (patch.allowCharacterCreation !== undefined) {
    assignments.push('allow_character_creation = ?')
    values.push(patch.allowCharacterCreation ? 1 : 0)
  }
  if (patch.maxActiveCharacters !== undefined) {
    assignments.push('max_active_characters = ?')
    values.push(patch.maxActiveCharacters)
  }
  if (patch.displayColor !== undefined) {
    assignments.push('display_color = ?')
    values.push(patch.displayColor)
  }
  if (patch.sortOrder !== undefined) {
    assignments.push('sort_order = ?')
    values.push(patch.sortOrder)
  }

  if (assignments.length > 0) {
    assignments.push('updated_at = ?')
    values.push(new Date().toISOString(), input.placeId)
    db.prepare(`UPDATE places SET ${assignments.join(', ')} WHERE id = ?`).run(...values)
  }

  upsertPlaceSearchDocument(db, input.placeId)
  return getRequiredPlace(db, input.placeId)
}
