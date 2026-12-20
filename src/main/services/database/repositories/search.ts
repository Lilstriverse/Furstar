import { randomUUID } from 'node:crypto'
import { CANON_STATE_LABELS_ZH, type CanonState } from '../../../../shared/contracts/constants'
import type { SearchQueryInput } from '../../../../shared/contracts/inputs'
import type {
  SearchEntityKind,
  SearchResponse,
  SearchResultItem
} from '../../../../shared/contracts/search'
import type { DatabaseHandle } from '../connection'

const FTS_TABLE = 'search_documents_fts'
const RESULT_LIMIT = 50
const FTS_MIN_LENGTH = 3

const SEARCH_KINDS: readonly SearchEntityKind[] = [
  'character',
  'place',
  'story',
  'event',
  'artwork',
  'quote'
]

/**
 * FTS5 能力按连接缓存：部分 SQLite 构建没有 trigram tokenizer，
 * 探测失败时全部退回 LIKE，索引仍是可用数据源。
 */
const ftsCapability = new WeakMap<DatabaseHandle, boolean>()

function detectFts(db: DatabaseHandle): boolean {
  const cached = ftsCapability.get(db)
  if (cached !== undefined) return cached
  let available = true
  try {
    db.exec(
      `CREATE VIRTUAL TABLE IF NOT EXISTS ${FTS_TABLE} USING fts5(title, body, tokenize='trigram')`
    )
  } catch {
    available = false
  }
  ftsCapability.set(db, available)
  return available
}

function documentCount(db: DatabaseHandle): number {
  const row = db.prepare('SELECT COUNT(*) AS count FROM search_documents').get() as {
    count: number
  }
  return row.count
}

interface SearchDocument {
  kind: SearchEntityKind
  refId: string
  characterId: string | null
  realmId: string | null
  placeId: string | null
  species: string
  statusId: string | null
  canonState: string | null
  title: string
  body: string
  updatedAt: string
}

function truncate(value: string, max: number): string {
  return value.length > max ? value.slice(0, max) : value
}

function syncFts(db: DatabaseHandle, rowId: number, title: string, body: string): void {
  if (!detectFts(db)) return
  try {
    db.prepare(`DELETE FROM ${FTS_TABLE} WHERE rowid = ?`).run(rowId)
    db.prepare(`INSERT INTO ${FTS_TABLE} (rowid, title, body) VALUES (?, ?, ?)`).run(
      rowId,
      title,
      body
    )
  } catch {
    ftsCapability.set(db, false)
  }
}

function removeFts(db: DatabaseHandle, rowId: number): void {
  if (!detectFts(db)) return
  try {
    db.prepare(`DELETE FROM ${FTS_TABLE} WHERE rowid = ?`).run(rowId)
  } catch {
    ftsCapability.set(db, false)
  }
}

function writeDocument(db: DatabaseHandle, document: SearchDocument): void {
  const existing = db
    .prepare('SELECT id, rowid AS row_id FROM search_documents WHERE kind = ? AND ref_id = ?')
    .get(document.kind, document.refId) as { id: string; row_id: number } | undefined

  if (existing) {
    db.prepare(
      `UPDATE search_documents
       SET character_id = ?, realm_id = ?, place_id = ?, species = ?, status_id = ?,
           canon_state = ?, title = ?, body = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      document.characterId,
      document.realmId,
      document.placeId,
      document.species,
      document.statusId,
      document.canonState,
      document.title,
      document.body,
      document.updatedAt,
      existing.id
    )
    syncFts(db, existing.row_id, document.title, document.body)
    return
  }

  const id = randomUUID()
  db.prepare(
    `INSERT INTO search_documents (
       id, kind, ref_id, character_id, realm_id, place_id, species,
       status_id, canon_state, title, body, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    document.kind,
    document.refId,
    document.characterId,
    document.realmId,
    document.placeId,
    document.species,
    document.statusId,
    document.canonState,
    document.title,
    document.body,
    document.updatedAt
  )
  const row = db.prepare('SELECT rowid AS row_id FROM search_documents WHERE id = ?').get(id) as {
    row_id: number
  }
  syncFts(db, row.row_id, document.title, document.body)
}

function deleteDocument(db: DatabaseHandle, kind: SearchEntityKind, refId: string): void {
  const existing = db
    .prepare('SELECT rowid AS row_id FROM search_documents WHERE kind = ? AND ref_id = ?')
    .get(kind, refId) as { row_id: number } | undefined
  if (!existing) return
  removeFts(db, existing.row_id)
  db.prepare('DELETE FROM search_documents WHERE kind = ? AND ref_id = ?').run(kind, refId)
}

interface CharacterIndexRow {
  id: string
  name: string
  species: string
  message: string | null
  current_status_id: string
  home_realm_id: string
  canon_state: string
  updated_at: string
  status_label: string | null
  placement_realm_id: string | null
  placement_place_id: string | null
}

function buildCharacterDocument(db: DatabaseHandle, characterId: string): SearchDocument | null {
  const row = db
    .prepare(
      `SELECT c.id, c.name, c.species, c.message, c.current_status_id, c.home_realm_id,
              c.canon_state, c.updated_at,
              s.label AS status_label,
              cp.realm_id AS placement_realm_id,
              cp.place_id AS placement_place_id
       FROM characters c
       LEFT JOIN statuses s ON s.id = c.current_status_id
       LEFT JOIN character_placements cp ON cp.character_id = c.id AND cp.ended_at IS NULL
       WHERE c.id = ? AND c.deleted_at IS NULL`
    )
    .get(characterId) as CharacterIndexRow | undefined
  if (!row) return null

  const canonLabel = CANON_STATE_LABELS_ZH[row.canon_state as CanonState] ?? ''
  const body = [row.species, row.message ?? '', row.status_label ?? '', canonLabel]
    .filter((part) => part.length > 0)
    .join('\n')

  return {
    kind: 'character',
    refId: row.id,
    characterId: row.id,
    realmId: row.placement_realm_id ?? row.home_realm_id,
    placeId: row.placement_place_id,
    species: row.species,
    statusId: row.current_status_id,
    canonState: row.canon_state,
    title: row.name,
    body,
    updatedAt: row.updated_at
  }
}

export function upsertCharacterSearchDocument(db: DatabaseHandle, characterId: string): void {
  const document = buildCharacterDocument(db, characterId)
  if (document) writeDocument(db, document)
  else deleteDocument(db, 'character', characterId)
}

export function removeCharacterSearchDocument(db: DatabaseHandle, characterId: string): void {
  if (detectFts(db)) {
    try {
      db.prepare(
        `DELETE FROM ${FTS_TABLE} WHERE rowid IN (
           SELECT rowid FROM search_documents WHERE character_id = ?
         )`
      ).run(characterId)
    } catch {
      ftsCapability.set(db, false)
    }
  }
  deleteDocument(db, 'character', characterId)
  db.prepare("DELETE FROM search_documents WHERE kind = 'quote' AND character_id = ?").run(
    characterId
  )
}

interface PlaceIndexRow {
  id: string
  name: string
  name_en: string | null
  description: string
  realm_id: string
  updated_at: string
}

export function upsertPlaceSearchDocument(db: DatabaseHandle, placeId: string): void {
  const row = db
    .prepare(
      `SELECT id, name, name_en, description, realm_id, updated_at
       FROM places WHERE id = ? AND deleted_at IS NULL`
    )
    .get(placeId) as PlaceIndexRow | undefined
  if (!row) {
    deleteDocument(db, 'place', placeId)
    return
  }

  writeDocument(db, {
    kind: 'place',
    refId: row.id,
    characterId: null,
    realmId: row.realm_id,
    placeId: row.id,
    species: '',
    statusId: null,
    canonState: null,
    title: row.name,
    body: [row.name_en ?? '', row.description].filter((part) => part.length > 0).join('\n'),
    updatedAt: row.updated_at
  })
}

interface QuoteIndexRow {
  id: string
  character_id: string
  content: string
  updated_at: string
  character_name: string
  realm_id: string | null
  place_id: string | null
}

export function upsertQuoteSearchDocument(db: DatabaseHandle, quoteId: string): void {
  const row = db
    .prepare(
      `SELECT q.id, q.character_id, q.content, q.updated_at,
              c.name AS character_name,
              cp.realm_id AS realm_id,
              cp.place_id AS place_id
       FROM quotes q
       JOIN characters c ON c.id = q.character_id AND c.deleted_at IS NULL
       LEFT JOIN character_placements cp ON cp.character_id = c.id AND cp.ended_at IS NULL
       WHERE q.id = ?`
    )
    .get(quoteId) as QuoteIndexRow | undefined
  if (!row) {
    deleteDocument(db, 'quote', quoteId)
    return
  }

  writeDocument(db, {
    kind: 'quote',
    refId: row.id,
    characterId: row.character_id,
    realmId: row.realm_id,
    placeId: row.place_id,
    species: '',
    statusId: null,
    canonState: null,
    title: truncate(row.content, 120),
    body: row.content,
    updatedAt: row.updated_at
  })
}

export function removeQuoteSearchDocument(db: DatabaseHandle, quoteId: string): void {
  deleteDocument(db, 'quote', quoteId)
}

export function rebuildSearchIndex(db: DatabaseHandle): {
  indexedAt: string
  documentCount: number
} {
  // FTS 建表必须在事务外完成，失败时只降级不阻塞重建。
  detectFts(db)

  const indexedAt = new Date().toISOString()
  db.transaction(() => {
    db.prepare('DELETE FROM search_documents').run()
    if (detectFts(db)) db.prepare(`DELETE FROM ${FTS_TABLE}`).run()

    const characterIds = db.prepare('SELECT id FROM characters WHERE deleted_at IS NULL').all() as {
      id: string
    }[]
    for (const row of characterIds) upsertCharacterSearchDocument(db, row.id)

    const placeIds = db.prepare('SELECT id FROM places WHERE deleted_at IS NULL').all() as {
      id: string
    }[]
    for (const row of placeIds) upsertPlaceSearchDocument(db, row.id)

    const quoteIds = db
      .prepare(
        `SELECT q.id AS id FROM quotes q
         JOIN characters c ON c.id = q.character_id
         WHERE c.deleted_at IS NULL`
      )
      .all() as { id: string }[]
    for (const row of quoteIds) upsertQuoteSearchDocument(db, row.id)
  })()

  return { indexedAt, documentCount: documentCount(db) }
}

/** 资料库打开时：索引为空或 FTS 与主表数量不一致则全量重建；失败只记录日志。 */
export function ensureSearchIndexOnOpen(db: DatabaseHandle): void {
  try {
    detectFts(db)
    const documents = documentCount(db)
    if (documents === 0) {
      rebuildSearchIndex(db)
      return
    }
    if (detectFts(db)) {
      let rows = 0
      try {
        rows = (db.prepare(`SELECT COUNT(*) AS count FROM ${FTS_TABLE}`).get() as { count: number })
          .count
      } catch {
        ftsCapability.set(db, false)
        return
      }
      if (rows !== documents) rebuildSearchIndex(db)
    }
  } catch (error) {
    console.warn('[furstar] 搜索索引初始化失败', error)
  }
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (match) => `\\${match}`)
}

function toFtsQuery(value: string): string {
  return `"${value.replace(/"/g, '""')}"`
}

interface SearchRow {
  id: string
  kind: string
  ref_id: string
  character_id: string | null
  realm_id: string | null
  place_id: string | null
  title: string
  body: string
  updated_at: string
  character_name: string | null
  character_species: string | null
  avatar_media_id: string | null
  place_name: string | null
  status_label: string | null
}

function mapResultItem(row: SearchRow): SearchResultItem {
  const kind = row.kind as SearchEntityKind
  const subtitle =
    kind === 'character'
      ? row.character_species || row.status_label || null
      : kind === 'quote'
        ? (row.character_name ?? null)
        : row.body
          ? truncate(row.body.split('\n')[0] ?? '', 120)
          : null

  return {
    kind,
    id: row.ref_id,
    characterId: row.character_id,
    title: row.title,
    subtitle,
    realmId: row.realm_id,
    placeId: row.place_id,
    thumbnailMediaId: kind === 'character' || kind === 'quote' ? row.avatar_media_id : null
  }
}

function buildFilterSql(filters: SearchQueryInput['filters'], values: unknown[]): string[] {
  const conditions: string[] = []
  if (!filters) return conditions

  if (filters.realmId) {
    conditions.push('d.realm_id = ?')
    values.push(filters.realmId)
  }
  if (filters.placeId) {
    conditions.push('d.place_id = ?')
    values.push(filters.placeId)
  }
  if (filters.species) {
    conditions.push('d.species = ?')
    values.push(filters.species)
  }
  if (filters.statusId) {
    conditions.push('d.status_id = ?')
    values.push(filters.statusId)
  }
  if (filters.canonState) {
    conditions.push('d.canon_state = ?')
    values.push(filters.canonState)
  }
  if (filters.kinds && filters.kinds.length > 0) {
    const kinds = filters.kinds.filter((kind) => SEARCH_KINDS.includes(kind))
    if (kinds.length > 0) {
      conditions.push(`d.kind IN (${kinds.map(() => '?').join(', ')})`)
      values.push(...kinds)
    }
  }
  if (filters.tagIds && filters.tagIds.length > 0) {
    conditions.push(
      `EXISTS (
         SELECT 1 FROM character_tags ct
         WHERE ct.character_id = d.character_id
           AND ct.tag_id IN (${filters.tagIds.map(() => '?').join(', ')})
       )`
    )
    values.push(...filters.tagIds)
  }
  if (filters.hasArtwork === true) {
    conditions.push(
      'EXISTS (SELECT 1 FROM artwork_characters ac WHERE ac.character_id = d.character_id)'
    )
  }
  if (filters.hasTimelineMedia === true) {
    conditions.push(
      `EXISTS (
         SELECT 1 FROM event_media em
         JOIN timeline_events te ON te.id = em.event_id
         WHERE te.character_id = d.character_id
       )`
    )
  }
  return conditions
}

interface QueryState {
  rows: SearchRow[]
  mode: 'fts' | 'like'
}

function runQuery(db: DatabaseHandle, input: SearchQueryInput): QueryState {
  const text = input.text.trim()
  // trigram 只适合连续子串；含空白时退回 LIKE，避免把整句当短语匹配。
  const useFts = text.length >= FTS_MIN_LENGTH && !/\s/.test(text) && detectFts(db)
  const values: unknown[] = []
  const conditions = buildFilterSql(input.filters, values)

  const baseSelect = `SELECT d.id, d.kind, d.ref_id, d.character_id, d.realm_id, d.place_id,
      d.title, d.body, d.updated_at,
      c.name AS character_name, c.species AS character_species,
      c.avatar_media_id AS avatar_media_id,
      p.name AS place_name, s.label AS status_label
    FROM search_documents d
    LEFT JOIN characters c ON c.id = d.character_id
    LEFT JOIN places p ON p.id = d.ref_id AND d.kind = 'place'
    LEFT JOIN statuses s ON s.id = d.status_id`

  const orderBy = `ORDER BY
      CASE d.kind WHEN 'character' THEN 0 WHEN 'place' THEN 1 ELSE 2 END,
      d.updated_at DESC
    LIMIT ${RESULT_LIMIT}`

  if (useFts) {
    const ftsCondition = 'search_documents_fts MATCH ?'
    values.unshift(toFtsQuery(text))
    const sql = `${baseSelect}
      JOIN search_documents_fts ON search_documents_fts.rowid = d.rowid
      WHERE ${[ftsCondition, ...conditions].join(' AND ')}
      ${orderBy}`
    try {
      const rows = db.prepare(sql).all(...values) as unknown as SearchRow[]
      return { rows, mode: 'fts' }
    } catch {
      ftsCapability.set(db, false)
    }
  }

  const likeValues: unknown[] = []
  const likeConditions = buildFilterSql(input.filters, likeValues)
  if (text.length > 0) {
    const pattern = `%${escapeLike(text)}%`
    likeConditions.unshift("(d.title LIKE ? ESCAPE '\\' OR d.body LIKE ? ESCAPE '\\')")
    likeValues.unshift(pattern, pattern)
  }
  const sql = `${baseSelect}
    ${likeConditions.length > 0 ? `WHERE ${likeConditions.join(' AND ')}` : ''}
    ${orderBy}`
  const rows = db.prepare(sql).all(...likeValues) as unknown as SearchRow[]
  return { rows, mode: 'like' }
}

export function searchDocuments(db: DatabaseHandle, input: SearchQueryInput): SearchResponse {
  const hasFilters = Boolean(input.filters && Object.keys(input.filters).length > 0)
  if (input.text.trim().length === 0 && !hasFilters) {
    return { query: input.text, items: [], total: 0 }
  }
  const { rows } = runQuery(db, input)
  const items = rows.map(mapResultItem)
  return { query: input.text, items, total: items.length }
}
