import { randomUUID } from 'node:crypto'
import type {
  CreateQuoteInput,
  ReorderInput,
  UpdateQuoteInput
} from '../../../../shared/contracts/inputs'
import type { Quote } from '../../../../shared/contracts/quote'
import { ServiceError, validationError } from '../../../errors'
import type { DatabaseHandle } from '../connection'
import {
  assertPatchNotEmpty,
  assertReorderIdsValid,
  requireActiveCharacter
} from './archive-guards'
import { mapQuote, type QuoteRow } from './mappers'
import { removeQuoteSearchDocument, upsertQuoteSearchDocument } from './search'

function getQuoteRow(db: DatabaseHandle, quoteId: string): QuoteRow | null {
  const row = db.prepare('SELECT * FROM quotes WHERE id = ?').get(quoteId) as QuoteRow | undefined
  return row ?? null
}

function getRequiredQuoteRow(db: DatabaseHandle, quoteId: string): QuoteRow {
  const row = getQuoteRow(db, quoteId)
  if (!row) throw new ServiceError('NOT_FOUND', '没有找到对应的心灵话语。')
  return row
}

export function selectQuotesByCharacter(db: DatabaseHandle, characterId: string): Quote[] {
  const rows = db
    .prepare(
      `SELECT * FROM quotes
       WHERE character_id = ?
       ORDER BY sort_order ASC, created_at ASC, id ASC`
    )
    .all(characterId) as unknown as QuoteRow[]
  return rows.map(mapQuote)
}

function nextQuoteSortOrder(db: DatabaseHandle, characterId: string): number {
  const row = db
    .prepare(
      `SELECT COALESCE(MAX(sort_order), -1) + 1 AS next
       FROM quotes WHERE character_id = ?`
    )
    .get(characterId) as { next: number }
  return row.next
}

export function listQuotesByCharacter(db: DatabaseHandle, characterId: string): Quote[] {
  requireActiveCharacter(db, characterId)
  return selectQuotesByCharacter(db, characterId)
}

export function createQuote(db: DatabaseHandle, input: CreateQuoteInput): Quote {
  requireActiveCharacter(db, input.characterId)
  const id = randomUUID()
  const now = new Date().toISOString()
  const sortOrder = input.sortOrder ?? nextQuoteSortOrder(db, input.characterId)

  db.transaction(() => {
    db.prepare(
      `INSERT INTO quotes (id, character_id, content, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(id, input.characterId, input.content, sortOrder, now, now)
    upsertQuoteSearchDocument(db, id)
  })()

  return mapQuote(getRequiredQuoteRow(db, id))
}

export function updateQuote(db: DatabaseHandle, input: UpdateQuoteInput): Quote {
  assertPatchNotEmpty(input.patch)
  getRequiredQuoteRow(db, input.quoteId)

  const patch = input.patch
  const assignments: string[] = []
  const values: unknown[] = []
  if (patch.content !== undefined) {
    assignments.push('content = ?')
    values.push(patch.content)
  }
  if (patch.sortOrder !== undefined) {
    assignments.push('sort_order = ?')
    values.push(patch.sortOrder)
  }
  assignments.push('updated_at = ?')
  values.push(new Date().toISOString(), input.quoteId)

  db.transaction(() => {
    db.prepare(`UPDATE quotes SET ${assignments.join(', ')} WHERE id = ?`).run(...values)
    upsertQuoteSearchDocument(db, input.quoteId)
  })()

  return mapQuote(getRequiredQuoteRow(db, input.quoteId))
}

export function deleteQuote(db: DatabaseHandle, quoteId: string): { quoteId: string } {
  getRequiredQuoteRow(db, quoteId)
  db.transaction(() => {
    db.prepare('DELETE FROM quotes WHERE id = ?').run(quoteId)
    removeQuoteSearchDocument(db, quoteId)
  })()
  return { quoteId }
}

export function reorderQuotes(db: DatabaseHandle, input: ReorderInput): Quote[] {
  requireActiveCharacter(db, input.characterId)
  assertReorderIdsValid(input.orderedIds)

  const rows = db
    .prepare(
      `SELECT id FROM quotes
       WHERE character_id = ?
       ORDER BY sort_order ASC, created_at ASC, id ASC`
    )
    .all(input.characterId) as { id: string }[]
  const existingIds = new Set(rows.map((row) => row.id))
  for (const id of input.orderedIds) {
    if (!existingIds.has(id)) {
      throw validationError([{ path: 'orderedIds', message: '只能重排同一角色的心灵话语。' }])
    }
  }

  const ordered = new Set(input.orderedIds)
  const finalOrder = [
    ...input.orderedIds,
    ...rows.map((row) => row.id).filter((id) => !ordered.has(id))
  ]
  const now = new Date().toISOString()

  db.transaction(() => {
    const update = db.prepare('UPDATE quotes SET sort_order = ?, updated_at = ? WHERE id = ?')
    finalOrder.forEach((id, index) => update.run(index, now, id))
  })()

  return selectQuotesByCharacter(db, input.characterId)
}
