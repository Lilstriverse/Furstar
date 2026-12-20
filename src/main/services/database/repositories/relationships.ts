import { randomUUID } from 'node:crypto'
import type {
  CreateRelationshipInput,
  ListRelationshipsInput,
  UpdateRelationshipInput
} from '../../../../shared/contracts/inputs'
import type { Relationship } from '../../../../shared/contracts/relationship'
import { ServiceError, validationError } from '../../../errors'
import type { DatabaseHandle } from '../connection'
import { assertPatchNotEmpty, requireActiveCharacter } from './archive-guards'
import { mapRelationship, type RelationshipRow } from './mappers'

function getRelationshipRow(db: DatabaseHandle, relationshipId: string): RelationshipRow | null {
  const row = db.prepare('SELECT * FROM relationships WHERE id = ?').get(relationshipId) as
    RelationshipRow | undefined
  return row ?? null
}

function getRequiredRelationshipRow(db: DatabaseHandle, relationshipId: string): RelationshipRow {
  const row = getRelationshipRow(db, relationshipId)
  if (!row) throw new ServiceError('NOT_FOUND', '没有找到对应的关系。')
  return row
}

export function listRelationships(
  db: DatabaseHandle,
  input: ListRelationshipsInput
): Relationship[] {
  const rows = input.characterId
    ? (db
        .prepare(
          `SELECT * FROM relationships
           WHERE source_character_id = ? OR target_character_id = ?
           ORDER BY sort_order ASC, created_at ASC, id ASC`
        )
        .all(input.characterId, input.characterId) as unknown as RelationshipRow[])
    : (db
        .prepare('SELECT * FROM relationships ORDER BY sort_order ASC, created_at ASC, id ASC')
        .all() as unknown as RelationshipRow[])
  return rows.map(mapRelationship)
}

export function createRelationship(
  db: DatabaseHandle,
  input: CreateRelationshipInput
): Relationship {
  if (input.sourceCharacterId === input.targetCharacterId) {
    throw validationError([{ path: 'targetCharacterId', message: '关系不能指向角色自己。' }])
  }
  requireActiveCharacter(db, input.sourceCharacterId)
  requireActiveCharacter(db, input.targetCharacterId)

  const id = randomUUID()
  const now = new Date().toISOString()
  const nextOrder = db
    .prepare('SELECT COALESCE(MAX(sort_order), -1) + 1 AS next FROM relationships')
    .get() as { next: number }
  const sortOrder = input.sortOrder ?? nextOrder.next

  db.prepare(
    `INSERT INTO relationships (
       id, source_character_id, target_character_id, label, note, sort_order,
       created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    input.sourceCharacterId,
    input.targetCharacterId,
    input.label,
    input.note ?? null,
    sortOrder,
    now,
    now
  )

  return mapRelationship(getRequiredRelationshipRow(db, id))
}

export function updateRelationship(
  db: DatabaseHandle,
  input: UpdateRelationshipInput
): Relationship {
  assertPatchNotEmpty(input.patch)
  getRequiredRelationshipRow(db, input.relationshipId)

  const patch = input.patch
  const assignments: string[] = []
  const values: unknown[] = []
  if (patch.label !== undefined) {
    assignments.push('label = ?')
    values.push(patch.label)
  }
  if (patch.note !== undefined) {
    assignments.push('note = ?')
    values.push(patch.note)
  }
  if (patch.sortOrder !== undefined) {
    assignments.push('sort_order = ?')
    values.push(patch.sortOrder)
  }
  assignments.push('updated_at = ?')
  values.push(new Date().toISOString(), input.relationshipId)

  db.prepare(`UPDATE relationships SET ${assignments.join(', ')} WHERE id = ?`).run(...values)
  return mapRelationship(getRequiredRelationshipRow(db, input.relationshipId))
}

export function deleteRelationship(
  db: DatabaseHandle,
  relationshipId: string
): { relationshipId: string } {
  getRequiredRelationshipRow(db, relationshipId)
  db.prepare('DELETE FROM relationships WHERE id = ?').run(relationshipId)
  return { relationshipId }
}
