import { randomUUID } from 'node:crypto'
import type { CharacterDetail, CharacterSummary } from '../../../../shared/contracts/character'
import type {
  CreateCharacterInput,
  ListCharactersInput,
  SetPlacementInput,
  UpdateCharacterInput
} from '../../../../shared/contracts/inputs'
import type {
  CharacterPlacement,
  PlacementCoordinate
} from '../../../../shared/contracts/placement'
import type { Quote } from '../../../../shared/contracts/quote'
import type { Status } from '../../../../shared/contracts/status'
import {
  buildPlacementFromRequest,
  endActivePlacement,
  validatePlacement
} from '../../../../shared/domain/placement'
import { isSqliteConstraintError, ServiceError } from '../../../errors'
import type { DatabaseHandle } from '../connection'
import {
  mapCharacter,
  mapCharacterSummary,
  mapPlacement,
  mapQuote,
  mapStatus,
  type CharacterRow,
  type CharacterSummaryRow,
  type PlacementRow,
  type QuoteRow,
  type StatusRow
} from './mappers'
import { getPlaceById } from './places'
import { getRealmById } from './realms'
import { removeCharacterSearchDocument, upsertCharacterSearchDocument } from './search'
import { getDefaultStatus, getRequiredStatus } from './statuses'

function getCharacterRow(
  db: DatabaseHandle,
  characterId: string,
  includeDeleted = false
): CharacterRow | null {
  const row = db
    .prepare(
      `SELECT * FROM characters WHERE id = ? ${includeDeleted ? '' : 'AND deleted_at IS NULL'}`
    )
    .get(characterId) as CharacterRow | undefined
  return row ?? null
}

export function getRequiredCharacterRow(db: DatabaseHandle, characterId: string): CharacterRow {
  const row = getCharacterRow(db, characterId)
  if (!row) throw new ServiceError('NOT_FOUND', '没有找到对应的角色。')
  return row
}

export function getActivePlacement(
  db: DatabaseHandle,
  characterId: string
): CharacterPlacement | null {
  const row = db
    .prepare('SELECT * FROM character_placements WHERE character_id = ? AND ended_at IS NULL')
    .get(characterId) as PlacementRow | undefined
  return row ? mapPlacement(row) : null
}

function getQuotes(db: DatabaseHandle, characterId: string): Quote[] {
  const rows = db
    .prepare('SELECT * FROM quotes WHERE character_id = ? ORDER BY sort_order, created_at')
    .all(characterId) as unknown as QuoteRow[]
  return rows.map(mapQuote)
}

function getStatus(db: DatabaseHandle, statusId: string): Status | null {
  const row = db.prepare('SELECT * FROM statuses WHERE id = ?').get(statusId) as
    StatusRow | undefined
  return row ? mapStatus(row) : null
}

export function getCharacterDetail(
  db: DatabaseHandle,
  characterId: string
): CharacterDetail | null {
  const row = getCharacterRow(db, characterId)
  if (!row) return null
  return {
    character: mapCharacter(row),
    placement: getActivePlacement(db, characterId),
    status: getStatus(db, row.current_status_id),
    quotes: getQuotes(db, characterId)
  }
}

function countActiveAt(
  db: DatabaseHandle,
  realmId: string,
  placeId: string,
  excludeCharacterId?: string
): number {
  const row = db
    .prepare(
      `SELECT COUNT(*) AS count FROM character_placements
       WHERE realm_id = ? AND place_id = ? AND ended_at IS NULL AND character_id <> ?`
    )
    .get(realmId, placeId, excludeCharacterId ?? '') as { count: number }
  return row.count
}

function validateTarget(
  db: DatabaseHandle,
  input: {
    characterId?: string
    homeRealmId: string
    movementScope: 'fixed' | 'cross_realm'
    realmId: string
    placeId: string
    coordinate: PlacementCoordinate
    isMove: boolean
  }
): void {
  const realm = getRealmById(db, input.realmId)
  if (!realm) throw new ServiceError('NOT_FOUND', '没有找到对应的宇宙层。')

  const place = getPlaceById(db, input.placeId)
  if (!place) throw new ServiceError('NOT_FOUND', '没有找到对应的地点。')

  const placeRealm = getRealmById(db, place.realmId)
  if (!placeRealm) throw new ServiceError('NOT_FOUND', '地点所属宇宙层无效。')

  const check = validatePlacement(
    {
      character: {
        homeRealmId: input.homeRealmId,
        movementScope: input.movementScope
      },
      targetRealm: { id: realm.id, code: realm.code },
      targetPlace: {
        realmCode: placeRealm.code,
        code: place.code,
        allowCharacterCreation: place.allowCharacterCreation,
        maxActiveCharacters: place.maxActiveCharacters
      },
      coordinate: input.coordinate,
      hasActivePlacement: false,
      activePlacementsAtTarget: countActiveAt(db, realm.id, place.id, input.characterId)
    },
    { isMove: input.isMove }
  )

  if (!check.ok) {
    const issue = check.issues[0]
    throw new ServiceError(issue.code, issue.message, { issues: check.issues })
  }
}

function ensureMediaExists(db: DatabaseHandle, mediaId: string | null | undefined): void {
  if (!mediaId) return
  const row = db
    .prepare("SELECT id FROM media_assets WHERE id = ? AND status = 'active'")
    .get(mediaId) as { id: string } | undefined
  if (!row) throw new ServiceError('NOT_FOUND', '没有找到对应的媒体文件。')
}

function recordStatusHistory(
  db: DatabaseHandle,
  characterId: string,
  statusId: string,
  changedAt: string
): void {
  db.prepare(
    `INSERT INTO character_status_history (id, character_id, status_id, changed_at)
     VALUES (?, ?, ?, ?)`
  ).run(randomUUID(), characterId, statusId, changedAt)
}

export function createCharacter(db: DatabaseHandle, input: CreateCharacterInput): CharacterDetail {
  const status = input.statusId ? getRequiredStatus(db, input.statusId) : getDefaultStatus(db)
  ensureMediaExists(db, input.avatarMediaId)

  validateTarget(db, {
    homeRealmId: input.realmId,
    movementScope: input.movementScope,
    realmId: input.realmId,
    placeId: input.placeId,
    coordinate: input.coordinate,
    isMove: false
  })

  const characterId = randomUUID()
  const placementId = randomUUID()
  const now = new Date().toISOString()
  const placement = buildPlacementFromRequest(
    {
      characterId,
      realmId: input.realmId,
      placeId: input.placeId,
      coordinate: input.coordinate
    },
    placementId,
    now
  )

  try {
    db.transaction(() => {
      db.prepare(
        `INSERT INTO characters (
           id, name, species, avatar_media_id, age_number, birthday_text, message,
           current_status_id, home_realm_id, movement_scope, canon_state,
           created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        characterId,
        input.name,
        input.species ?? '',
        input.avatarMediaId ?? null,
        input.ageNumber ?? null,
        input.birthdayText ?? null,
        input.message ?? null,
        status.id,
        input.realmId,
        input.movementScope,
        input.canonState,
        now,
        now
      )

      db.prepare(
        `INSERT INTO character_placements (
           id, character_id, realm_id, place_id, coordinate_kind, latitude, longitude,
           altitude_km, scene_id, position_x, position_y, position_z, created_at, ended_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`
      ).run(
        placement.id,
        placement.characterId,
        placement.realmId,
        placement.placeId,
        placement.coordinateKind,
        placement.latitude,
        placement.longitude,
        placement.altitudeKm,
        placement.sceneId,
        placement.positionX,
        placement.positionY,
        placement.positionZ,
        placement.createdAt
      )

      recordStatusHistory(db, characterId, status.id, now)
      upsertCharacterSearchDocument(db, characterId)
    })()
  } catch (error) {
    if (isSqliteConstraintError(error)) {
      throw new ServiceError('PLACEMENT_CONFLICT', '这个角色已经有一个当前位置。')
    }
    throw error
  }

  const detail = getCharacterDetail(db, characterId)
  if (!detail) throw new ServiceError('INTERNAL', '角色创建后读取失败。')
  return detail
}

export function listCharacters(
  db: DatabaseHandle,
  filter: ListCharactersInput
): CharacterSummary[] {
  const conditions: string[] = ['(? = 1 OR c.deleted_at IS NULL)']
  const values: unknown[] = [filter.includeDeleted ? 1 : 0]

  if (filter.realmId) {
    conditions.push('cp.realm_id = ?')
    values.push(filter.realmId)
  }
  if (filter.placeId) {
    conditions.push('cp.place_id = ?')
    values.push(filter.placeId)
  }
  if (filter.statusId) {
    conditions.push('c.current_status_id = ?')
    values.push(filter.statusId)
  }
  if (filter.canonState) {
    conditions.push('c.canon_state = ?')
    values.push(filter.canonState)
  }
  if (filter.text) {
    conditions.push('(c.name LIKE ? OR c.species LIKE ?)')
    const pattern = `%${filter.text}%`
    values.push(pattern, pattern)
  }
  if (filter.tagIds && filter.tagIds.length > 0) {
    const placeholders = filter.tagIds.map(() => '?').join(', ')
    conditions.push(
      `EXISTS (
         SELECT 1 FROM character_tags ct
         WHERE ct.character_id = c.id AND ct.tag_id IN (${placeholders})
       )`
    )
    values.push(...filter.tagIds)
  }

  const rows = db
    .prepare(
      `WITH ranked AS (
         SELECT cp.*,
           ROW_NUMBER() OVER (
             PARTITION BY cp.character_id
             ORDER BY CASE WHEN cp.ended_at IS NULL THEN 0 ELSE 1 END, cp.created_at DESC
           ) AS rn
         FROM character_placements cp
       )
       SELECT c.*,
         cp.id AS placement_id,
         cp.realm_id AS placement_realm_id,
         cp.place_id AS placement_place_id,
         pl.name AS place_name,
         s.label AS status_label,
         s.color AS status_color
       FROM characters c
       JOIN ranked cp ON cp.character_id = c.id AND cp.rn = 1
       LEFT JOIN places pl ON pl.id = cp.place_id
       LEFT JOIN statuses s ON s.id = c.current_status_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY c.name COLLATE NOCASE`
    )
    .all(...values) as unknown as CharacterSummaryRow[]

  return rows.map(mapCharacterSummary)
}

export function updateCharacter(db: DatabaseHandle, input: UpdateCharacterInput): CharacterDetail {
  getRequiredCharacterRow(db, input.characterId)
  const patch = input.patch
  ensureMediaExists(db, patch.avatarMediaId)
  const assignments: string[] = []
  const values: unknown[] = []
  const now = new Date().toISOString()

  if (patch.name !== undefined) {
    assignments.push('name = ?')
    values.push(patch.name)
  }
  if (patch.species !== undefined) {
    assignments.push('species = ?')
    values.push(patch.species)
  }
  if (patch.avatarMediaId !== undefined) {
    assignments.push('avatar_media_id = ?')
    values.push(patch.avatarMediaId)
  }
  if (patch.ageNumber !== undefined) {
    assignments.push('age_number = ?')
    values.push(patch.ageNumber)
  }
  if (patch.birthdayText !== undefined) {
    assignments.push('birthday_text = ?')
    values.push(patch.birthdayText)
  }
  if (patch.message !== undefined) {
    assignments.push('message = ?')
    values.push(patch.message)
  }
  if (patch.canonState !== undefined) {
    assignments.push('canon_state = ?')
    values.push(patch.canonState)
  }
  if (patch.statusId !== undefined) {
    getRequiredStatus(db, patch.statusId)
    assignments.push('current_status_id = ?')
    values.push(patch.statusId)
  }

  assignments.push('updated_at = ?')
  values.push(now, input.characterId)

  db.transaction(() => {
    db.prepare(`UPDATE characters SET ${assignments.join(', ')} WHERE id = ?`).run(...values)
    if (patch.statusId !== undefined) {
      recordStatusHistory(db, input.characterId, patch.statusId, now)
    }
    upsertCharacterSearchDocument(db, input.characterId)
  })()

  const detail = getCharacterDetail(db, input.characterId)
  if (!detail) throw new ServiceError('INTERNAL', '角色更新后读取失败。')
  return detail
}

export function softDeleteCharacter(
  db: DatabaseHandle,
  characterId: string
): { characterId: string; deletedAt: string } {
  getRequiredCharacterRow(db, characterId)
  const deletedAt = new Date().toISOString()

  db.transaction(() => {
    db.prepare('UPDATE characters SET deleted_at = ?, updated_at = ? WHERE id = ?').run(
      deletedAt,
      deletedAt,
      characterId
    )
    db.prepare(
      'UPDATE character_placements SET ended_at = ? WHERE character_id = ? AND ended_at IS NULL'
    ).run(deletedAt, characterId)
    removeCharacterSearchDocument(db, characterId)
  })()

  return { characterId, deletedAt }
}

export function setCharacterPlacement(
  db: DatabaseHandle,
  input: SetPlacementInput
): CharacterPlacement {
  const characterRow = getRequiredCharacterRow(db, input.characterId)
  const character = mapCharacter(characterRow)

  validateTarget(db, {
    characterId: input.characterId,
    homeRealmId: character.homeRealmId,
    movementScope: character.movementScope,
    realmId: input.realmId,
    placeId: input.placeId,
    coordinate: input.coordinate,
    isMove: true
  })

  const now = new Date().toISOString()
  const placement = buildPlacementFromRequest(
    {
      characterId: input.characterId,
      realmId: input.realmId,
      placeId: input.placeId,
      coordinate: input.coordinate
    },
    randomUUID(),
    now
  )

  try {
    db.transaction(() => {
      const active = getActivePlacement(db, input.characterId)
      if (active) {
        const ended = endActivePlacement(active, now)
        db.prepare(
          'UPDATE character_placements SET ended_at = ? WHERE id = ? AND ended_at IS NULL'
        ).run(ended.endedAt, active.id)
      }

      db.prepare(
        `INSERT INTO character_placements (
           id, character_id, realm_id, place_id, coordinate_kind, latitude, longitude,
           altitude_km, scene_id, position_x, position_y, position_z, created_at, ended_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`
      ).run(
        placement.id,
        placement.characterId,
        placement.realmId,
        placement.placeId,
        placement.coordinateKind,
        placement.latitude,
        placement.longitude,
        placement.altitudeKm,
        placement.sceneId,
        placement.positionX,
        placement.positionY,
        placement.positionZ,
        placement.createdAt
      )
      db.prepare('UPDATE characters SET updated_at = ? WHERE id = ?').run(now, input.characterId)
      upsertCharacterSearchDocument(db, input.characterId)
    })()
  } catch (error) {
    if (isSqliteConstraintError(error)) {
      throw new ServiceError('PLACEMENT_CONFLICT', '这个角色已经有一个当前位置。')
    }
    throw error
  }

  return placement
}

export function setCharacterStatus(
  db: DatabaseHandle,
  characterId: string,
  statusId: string
): { characterId: string; statusId: string; changedAt: string } {
  getRequiredCharacterRow(db, characterId)
  getRequiredStatus(db, statusId)
  const changedAt = new Date().toISOString()

  db.transaction(() => {
    db.prepare('UPDATE characters SET current_status_id = ?, updated_at = ? WHERE id = ?').run(
      statusId,
      changedAt,
      characterId
    )
    recordStatusHistory(db, characterId, statusId, changedAt)
    upsertCharacterSearchDocument(db, characterId)
  })()

  return { characterId, statusId, changedAt }
}

export function getCharacterQuotes(db: DatabaseHandle, characterId: string): Quote[] {
  getRequiredCharacterRow(db, characterId)
  return getQuotes(db, characterId)
}
