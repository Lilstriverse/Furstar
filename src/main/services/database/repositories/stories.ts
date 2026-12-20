import { randomUUID } from 'node:crypto'
import type {
  CreateStoryDocumentInput,
  ReorderInput,
  UpdateStoryDocumentInput
} from '../../../../shared/contracts/inputs'
import type { StoryDocument } from '../../../../shared/contracts/story'
import { ServiceError, validationError } from '../../../errors'
import type { DatabaseHandle } from '../connection'
import {
  assertPatchNotEmpty,
  assertReorderIdsValid,
  requireActiveCharacter,
  validateStoryContentJson
} from './archive-guards'
import { mapStoryDocument, type StoryDocumentRow } from './mappers'

function getActiveStoryRow(db: DatabaseHandle, documentId: string): StoryDocumentRow | null {
  const row = db
    .prepare('SELECT * FROM story_documents WHERE id = ? AND deleted_at IS NULL')
    .get(documentId) as StoryDocumentRow | undefined
  return row ?? null
}

function getRequiredActiveStoryRow(db: DatabaseHandle, documentId: string): StoryDocumentRow {
  const row = getActiveStoryRow(db, documentId)
  if (!row) throw new ServiceError('NOT_FOUND', '没有找到对应的故事文档。')
  return row
}

function selectStoryDocuments(db: DatabaseHandle, characterId: string): StoryDocument[] {
  const rows = db
    .prepare(
      `SELECT * FROM story_documents
       WHERE character_id = ? AND deleted_at IS NULL
       ORDER BY sort_order ASC, created_at ASC, id ASC`
    )
    .all(characterId) as unknown as StoryDocumentRow[]
  return rows.map(mapStoryDocument)
}

function nextStorySortOrder(db: DatabaseHandle, characterId: string): number {
  const row = db
    .prepare(
      `SELECT COALESCE(MAX(sort_order), -1) + 1 AS next
       FROM story_documents WHERE character_id = ? AND deleted_at IS NULL`
    )
    .get(characterId) as { next: number }
  return row.next
}

export function listStoryDocumentsByCharacter(
  db: DatabaseHandle,
  characterId: string
): StoryDocument[] {
  requireActiveCharacter(db, characterId)
  return selectStoryDocuments(db, characterId)
}

export function createStoryDocument(
  db: DatabaseHandle,
  input: CreateStoryDocumentInput
): StoryDocument {
  requireActiveCharacter(db, input.characterId)
  validateStoryContentJson(input.contentJson)

  const id = randomUUID()
  const now = new Date().toISOString()
  const sortOrder = input.sortOrder ?? nextStorySortOrder(db, input.characterId)

  db.prepare(
    `INSERT INTO story_documents (
       id, character_id, title, stage_label, content_json, sort_order,
       created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    input.characterId,
    input.title,
    input.stageLabel ?? null,
    input.contentJson,
    sortOrder,
    now,
    now
  )

  return mapStoryDocument(getRequiredActiveStoryRow(db, id))
}

export function updateStoryDocument(
  db: DatabaseHandle,
  input: UpdateStoryDocumentInput
): StoryDocument {
  assertPatchNotEmpty(input.patch)
  getRequiredActiveStoryRow(db, input.documentId)

  const patch = input.patch
  if (patch.contentJson !== undefined) validateStoryContentJson(patch.contentJson)

  const assignments: string[] = []
  const values: unknown[] = []
  const now = new Date().toISOString()

  if (patch.title !== undefined) {
    assignments.push('title = ?')
    values.push(patch.title)
  }
  if (patch.stageLabel !== undefined) {
    assignments.push('stage_label = ?')
    values.push(patch.stageLabel)
  }
  if (patch.contentJson !== undefined) {
    assignments.push('content_json = ?')
    values.push(patch.contentJson)
  }
  if (patch.sortOrder !== undefined) {
    assignments.push('sort_order = ?')
    values.push(patch.sortOrder)
  }

  assignments.push('updated_at = ?')
  values.push(now, input.documentId)
  db.prepare(`UPDATE story_documents SET ${assignments.join(', ')} WHERE id = ?`).run(...values)

  return mapStoryDocument(getRequiredActiveStoryRow(db, input.documentId))
}

export function reorderStoryDocuments(db: DatabaseHandle, input: ReorderInput): StoryDocument[] {
  requireActiveCharacter(db, input.characterId)
  assertReorderIdsValid(input.orderedIds)

  const rows = db
    .prepare(
      `SELECT id FROM story_documents
       WHERE character_id = ? AND deleted_at IS NULL
       ORDER BY sort_order ASC, created_at ASC, id ASC`
    )
    .all(input.characterId) as { id: string }[]
  const existingIds = new Set(rows.map((row) => row.id))
  for (const id of input.orderedIds) {
    if (!existingIds.has(id)) {
      throw validationError([
        { path: 'orderedIds', message: '只能重排同一角色下未删除的故事文档。' }
      ])
    }
  }

  const ordered = new Set(input.orderedIds)
  const finalOrder = [
    ...input.orderedIds,
    ...rows.map((row) => row.id).filter((id) => !ordered.has(id))
  ]
  const now = new Date().toISOString()

  db.transaction(() => {
    const update = db.prepare(
      'UPDATE story_documents SET sort_order = ?, updated_at = ? WHERE id = ?'
    )
    finalOrder.forEach((id, index) => update.run(index, now, id))
  })()

  return selectStoryDocuments(db, input.characterId)
}

export function softDeleteStoryDocument(
  db: DatabaseHandle,
  documentId: string
): { documentId: string; deletedAt: string } {
  getRequiredActiveStoryRow(db, documentId)
  const deletedAt = new Date().toISOString()
  db.prepare('UPDATE story_documents SET deleted_at = ?, updated_at = ? WHERE id = ?').run(
    deletedAt,
    deletedAt,
    documentId
  )
  return { documentId, deletedAt }
}
