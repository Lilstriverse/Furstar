import { randomUUID } from 'node:crypto'
import type {
  AttachTimelineMediaInput,
  CreateTimelineEventInput,
  DetachTimelineMediaInput,
  ReorderInput,
  UpdateTimelineEventInput
} from '../../../../shared/contracts/inputs'
import type { TimelineEvent, TimelineEventMedia } from '../../../../shared/contracts/timeline'
import { ServiceError, validationError } from '../../../errors'
import type { DatabaseHandle } from '../connection'
import {
  assertPatchNotEmpty,
  assertReorderIdsValid,
  requireActiveCharacter,
  requireActiveMedia
} from './archive-guards'
import {
  mapTimelineEvent,
  mapTimelineEventMedia,
  type TimelineEventMediaRow,
  type TimelineEventRow
} from './mappers'
import { getPlaceById } from './places'

function getActiveEventRow(db: DatabaseHandle, eventId: string): TimelineEventRow | null {
  const row = db
    .prepare('SELECT * FROM timeline_events WHERE id = ? AND deleted_at IS NULL')
    .get(eventId) as TimelineEventRow | undefined
  return row ?? null
}

function getRequiredActiveEventRow(db: DatabaseHandle, eventId: string): TimelineEventRow {
  const row = getActiveEventRow(db, eventId)
  if (!row) throw new ServiceError('NOT_FOUND', '没有找到对应的生命线事件。')
  return row
}

function validateTimelineReferences(
  db: DatabaseHandle,
  characterId: string,
  placeId: string | null | undefined,
  storyDocumentId: string | null | undefined
): void {
  if (placeId) {
    const place = getPlaceById(db, placeId)
    if (!place) throw new ServiceError('NOT_FOUND', '没有找到对应的地点。')
  }
  if (storyDocumentId) {
    const row = db
      .prepare('SELECT id, character_id FROM story_documents WHERE id = ? AND deleted_at IS NULL')
      .get(storyDocumentId) as { id: string; character_id: string } | undefined
    if (!row) throw new ServiceError('NOT_FOUND', '没有找到对应的故事文档。')
    if (row.character_id !== characterId) {
      throw validationError([
        { path: 'storyDocumentId', message: '关联的故事文档必须属于同一角色。' }
      ])
    }
  }
}

function selectTimelineEvents(db: DatabaseHandle, characterId: string): TimelineEvent[] {
  const rows = db
    .prepare(
      `SELECT * FROM timeline_events
       WHERE character_id = ? AND deleted_at IS NULL
       ORDER BY sort_index ASC, created_at ASC, id ASC`
    )
    .all(characterId) as unknown as TimelineEventRow[]
  return rows.map(mapTimelineEvent)
}

function nextTimelineSortIndex(db: DatabaseHandle, characterId: string): number {
  const row = db
    .prepare(
      `SELECT COALESCE(MAX(sort_index), -1) + 1 AS next
       FROM timeline_events WHERE character_id = ? AND deleted_at IS NULL`
    )
    .get(characterId) as { next: number }
  return row.next
}

export function listTimelineEventsByCharacter(
  db: DatabaseHandle,
  characterId: string
): TimelineEvent[] {
  requireActiveCharacter(db, characterId)
  return selectTimelineEvents(db, characterId)
}

export function createTimelineEvent(
  db: DatabaseHandle,
  input: CreateTimelineEventInput
): TimelineEvent {
  requireActiveCharacter(db, input.characterId)
  validateTimelineReferences(db, input.characterId, input.placeId, input.storyDocumentId)

  const id = randomUUID()
  const now = new Date().toISOString()
  const sortIndex = input.sortIndex ?? nextTimelineSortIndex(db, input.characterId)

  db.prepare(
    `INSERT INTO timeline_events (
       id, character_id, title, description, time_display, time_kind, sort_index,
       place_id, story_document_id, created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    input.characterId,
    input.title,
    input.description,
    input.timeDisplay,
    input.timeKind,
    sortIndex,
    input.placeId ?? null,
    input.storyDocumentId ?? null,
    now,
    now
  )

  return mapTimelineEvent(getRequiredActiveEventRow(db, id))
}

export function updateTimelineEvent(
  db: DatabaseHandle,
  input: UpdateTimelineEventInput
): TimelineEvent {
  assertPatchNotEmpty(input.patch)
  const existing = getRequiredActiveEventRow(db, input.eventId)
  const patch = input.patch

  if (patch.placeId !== undefined) {
    validateTimelineReferences(db, existing.character_id, patch.placeId, undefined)
  }
  if (patch.storyDocumentId !== undefined) {
    validateTimelineReferences(db, existing.character_id, undefined, patch.storyDocumentId)
  }

  const assignments: string[] = []
  const values: unknown[] = []
  const now = new Date().toISOString()

  if (patch.title !== undefined) {
    assignments.push('title = ?')
    values.push(patch.title)
  }
  if (patch.description !== undefined) {
    assignments.push('description = ?')
    values.push(patch.description)
  }
  if (patch.timeDisplay !== undefined) {
    assignments.push('time_display = ?')
    values.push(patch.timeDisplay)
  }
  if (patch.timeKind !== undefined) {
    assignments.push('time_kind = ?')
    values.push(patch.timeKind)
  }
  if (patch.sortIndex !== undefined) {
    assignments.push('sort_index = ?')
    values.push(patch.sortIndex)
  }
  if (patch.placeId !== undefined) {
    assignments.push('place_id = ?')
    values.push(patch.placeId)
  }
  if (patch.storyDocumentId !== undefined) {
    assignments.push('story_document_id = ?')
    values.push(patch.storyDocumentId)
  }

  assignments.push('updated_at = ?')
  values.push(now, input.eventId)
  db.prepare(`UPDATE timeline_events SET ${assignments.join(', ')} WHERE id = ?`).run(...values)

  return mapTimelineEvent(getRequiredActiveEventRow(db, input.eventId))
}

export function reorderTimelineEvents(db: DatabaseHandle, input: ReorderInput): TimelineEvent[] {
  requireActiveCharacter(db, input.characterId)
  assertReorderIdsValid(input.orderedIds)

  const rows = db
    .prepare(
      `SELECT id FROM timeline_events
       WHERE character_id = ? AND deleted_at IS NULL
       ORDER BY sort_index ASC, created_at ASC, id ASC`
    )
    .all(input.characterId) as { id: string }[]
  const existingIds = new Set(rows.map((row) => row.id))
  for (const id of input.orderedIds) {
    if (!existingIds.has(id)) {
      throw validationError([
        { path: 'orderedIds', message: '只能重排同一角色下未删除的生命线事件。' }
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
      'UPDATE timeline_events SET sort_index = ?, updated_at = ? WHERE id = ?'
    )
    finalOrder.forEach((id, index) => update.run(index, now, id))
  })()

  return selectTimelineEvents(db, input.characterId)
}

export function attachTimelineMedia(
  db: DatabaseHandle,
  input: AttachTimelineMediaInput
): TimelineEventMedia {
  getRequiredActiveEventRow(db, input.eventId)
  requireActiveMedia(db, input.mediaId)

  db.prepare(
    `INSERT INTO event_media (event_id, media_id, caption, sort_order)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(event_id, media_id) DO UPDATE SET
       caption = excluded.caption,
       sort_order = excluded.sort_order`
  ).run(input.eventId, input.mediaId, input.caption ?? null, input.sortOrder)

  const row = db
    .prepare(
      `SELECT event_id, media_id, caption, sort_order FROM event_media
       WHERE event_id = ? AND media_id = ?`
    )
    .get(input.eventId, input.mediaId) as TimelineEventMediaRow
  return mapTimelineEventMedia(row)
}

export function listTimelineEventMedia(db: DatabaseHandle, eventId: string): TimelineEventMedia[] {
  getRequiredActiveEventRow(db, eventId)
  const rows = db
    .prepare(
      `SELECT event_id, media_id, caption, sort_order FROM event_media
       WHERE event_id = ?
       ORDER BY sort_order ASC, rowid ASC`
    )
    .all(eventId) as unknown as TimelineEventMediaRow[]
  return rows.map(mapTimelineEventMedia)
}

export function detachTimelineMedia(
  db: DatabaseHandle,
  input: DetachTimelineMediaInput
): { eventId: string; mediaId: string } {
  getRequiredActiveEventRow(db, input.eventId)
  const result = db
    .prepare('DELETE FROM event_media WHERE event_id = ? AND media_id = ?')
    .run(input.eventId, input.mediaId)
  if (result.changes === 0) {
    throw new ServiceError('NOT_FOUND', '没有找到对应的媒体关联。')
  }
  return { eventId: input.eventId, mediaId: input.mediaId }
}

export function softDeleteTimelineEvent(
  db: DatabaseHandle,
  eventId: string
): { eventId: string; deletedAt: string } {
  getRequiredActiveEventRow(db, eventId)
  const deletedAt = new Date().toISOString()
  db.prepare('UPDATE timeline_events SET deleted_at = ?, updated_at = ? WHERE id = ?').run(
    deletedAt,
    deletedAt,
    eventId
  )
  return { eventId, deletedAt }
}
