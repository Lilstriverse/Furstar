import { randomUUID } from 'node:crypto'
import type { Artwork, ArtworkMedia } from '../../../../shared/contracts/artwork'
import type {
  AttachArtworkMediaInput,
  CreateArtworkInput,
  DetachArtworkMediaInput,
  ListArtworksInput,
  UpdateArtworkInput
} from '../../../../shared/contracts/inputs'
import { ServiceError } from '../../../errors'
import type { DatabaseHandle } from '../connection'
import {
  assertPatchNotEmpty,
  requireActiveCharacter,
  requireActiveMedia,
  validateMoneyFields
} from './archive-guards'
import { getRequiredArtist } from './artists'
import { mapArtwork, mapArtworkMedia, type ArtworkMediaRow, type ArtworkRow } from './mappers'

function getActiveArtworkRow(db: DatabaseHandle, artworkId: string): ArtworkRow | null {
  const row = db
    .prepare('SELECT * FROM artworks WHERE id = ? AND deleted_at IS NULL')
    .get(artworkId) as ArtworkRow | undefined
  return row ?? null
}

function getRequiredActiveArtworkRow(db: DatabaseHandle, artworkId: string): ArtworkRow {
  const row = getActiveArtworkRow(db, artworkId)
  if (!row) throw new ServiceError('NOT_FOUND', '没有找到对应的稿件。')
  return row
}

function uniqueIds(ids: readonly string[]): string[] {
  return [...new Set(ids)]
}

function validateArtworkCharacters(db: DatabaseHandle, characterIds: readonly string[]): string[] {
  const unique = uniqueIds(characterIds)
  for (const characterId of unique) requireActiveCharacter(db, characterId)
  return unique
}

function validateArtworkMediaIds(db: DatabaseHandle, mediaIds: readonly string[]): string[] {
  const unique = uniqueIds(mediaIds)
  for (const mediaId of unique) requireActiveMedia(db, mediaId)
  return unique
}

export function listArtworks(db: DatabaseHandle, input: ListArtworksInput): Artwork[] {
  const conditions: string[] = []
  const values: unknown[] = []
  if (input.includeDeleted !== true) conditions.push('a.deleted_at IS NULL')
  if (input.characterId) {
    conditions.push(
      `EXISTS (
         SELECT 1 FROM artwork_characters ac
         WHERE ac.artwork_id = a.id AND ac.character_id = ?
       )`
    )
    values.push(input.characterId)
  }
  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''
  const rows = db
    .prepare(`SELECT a.* FROM artworks a ${where} ORDER BY a.created_at ASC, a.rowid ASC`)
    .all(...values) as unknown as ArtworkRow[]
  return rows.map(mapArtwork)
}

export function listArtworksByCharacter(db: DatabaseHandle, characterId: string): Artwork[] {
  requireActiveCharacter(db, characterId)
  return listArtworks(db, { characterId, includeDeleted: false })
}

export function createArtwork(db: DatabaseHandle, input: CreateArtworkInput): Artwork {
  validateMoneyFields(input.priceMinor, input.currencyCode)
  if (input.artistId) getRequiredArtist(db, input.artistId)
  const characterIds = validateArtworkCharacters(db, input.characterIds ?? [])
  const mediaIds = validateArtworkMediaIds(db, input.mediaIds ?? [])

  const id = randomUUID()
  const now = new Date().toISOString()

  db.transaction(() => {
    db.prepare(
      `INSERT INTO artworks (
         id, title, artist_id, date_display, price_minor, currency_code,
         license_text, commission_status, notes, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      input.title,
      input.artistId ?? null,
      input.dateDisplay,
      input.priceMinor ?? null,
      input.currencyCode ?? null,
      input.licenseText ?? null,
      input.commissionStatus ?? null,
      input.notes ?? null,
      now,
      now
    )

    const insertCharacter = db.prepare(
      'INSERT INTO artwork_characters (artwork_id, character_id) VALUES (?, ?)'
    )
    for (const characterId of characterIds) insertCharacter.run(id, characterId)

    const insertMedia = db.prepare(
      `INSERT INTO artwork_media (artwork_id, media_id, role, sort_order)
       VALUES (?, ?, 'attachment', ?)`
    )
    mediaIds.forEach((mediaId, index) => insertMedia.run(id, mediaId, index))
  })()

  return mapArtwork(getRequiredActiveArtworkRow(db, id))
}

export function updateArtwork(db: DatabaseHandle, input: UpdateArtworkInput): Artwork {
  assertPatchNotEmpty(input.patch)
  getRequiredActiveArtworkRow(db, input.artworkId)
  const patch = input.patch
  validateMoneyFields(patch.priceMinor, patch.currencyCode)
  if (patch.artistId) getRequiredArtist(db, patch.artistId)

  const assignments: string[] = []
  const values: unknown[] = []
  const now = new Date().toISOString()

  if (patch.title !== undefined) {
    assignments.push('title = ?')
    values.push(patch.title)
  }
  if (patch.artistId !== undefined) {
    assignments.push('artist_id = ?')
    values.push(patch.artistId)
  }
  if (patch.dateDisplay !== undefined) {
    assignments.push('date_display = ?')
    values.push(patch.dateDisplay)
  }
  if (patch.priceMinor !== undefined) {
    assignments.push('price_minor = ?')
    values.push(patch.priceMinor)
  }
  if (patch.currencyCode !== undefined) {
    assignments.push('currency_code = ?')
    values.push(patch.currencyCode)
  }
  if (patch.licenseText !== undefined) {
    assignments.push('license_text = ?')
    values.push(patch.licenseText)
  }
  if (patch.commissionStatus !== undefined) {
    assignments.push('commission_status = ?')
    values.push(patch.commissionStatus)
  }
  if (patch.notes !== undefined) {
    assignments.push('notes = ?')
    values.push(patch.notes)
  }

  assignments.push('updated_at = ?')
  values.push(now, input.artworkId)
  db.prepare(`UPDATE artworks SET ${assignments.join(', ')} WHERE id = ?`).run(...values)

  return mapArtwork(getRequiredActiveArtworkRow(db, input.artworkId))
}

export function attachArtworkMedia(
  db: DatabaseHandle,
  input: AttachArtworkMediaInput
): ArtworkMedia {
  getRequiredActiveArtworkRow(db, input.artworkId)
  requireActiveMedia(db, input.mediaId)
  const role = input.role ?? 'attachment'

  db.prepare(
    `INSERT INTO artwork_media (artwork_id, media_id, role, sort_order)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(artwork_id, media_id) DO UPDATE SET
       role = excluded.role,
       sort_order = excluded.sort_order`
  ).run(input.artworkId, input.mediaId, role, input.sortOrder)

  const row = db
    .prepare(
      `SELECT artwork_id, media_id, role, sort_order FROM artwork_media
       WHERE artwork_id = ? AND media_id = ?`
    )
    .get(input.artworkId, input.mediaId) as ArtworkMediaRow
  return mapArtworkMedia(row)
}

export function listArtworkMedia(db: DatabaseHandle, artworkId: string): ArtworkMedia[] {
  getRequiredActiveArtworkRow(db, artworkId)
  const rows = db
    .prepare(
      `SELECT artwork_id, media_id, role, sort_order FROM artwork_media
       WHERE artwork_id = ?
       ORDER BY sort_order ASC, rowid ASC`
    )
    .all(artworkId) as unknown as ArtworkMediaRow[]
  return rows.map(mapArtworkMedia)
}

export function detachArtworkMedia(
  db: DatabaseHandle,
  input: DetachArtworkMediaInput
): { artworkId: string; mediaId: string } {
  getRequiredActiveArtworkRow(db, input.artworkId)
  const result = db
    .prepare('DELETE FROM artwork_media WHERE artwork_id = ? AND media_id = ?')
    .run(input.artworkId, input.mediaId)
  if (result.changes === 0) {
    throw new ServiceError('NOT_FOUND', '没有找到对应的媒体关联。')
  }
  return { artworkId: input.artworkId, mediaId: input.mediaId }
}

export function softDeleteArtwork(
  db: DatabaseHandle,
  artworkId: string
): { artworkId: string; deletedAt: string } {
  getRequiredActiveArtworkRow(db, artworkId)
  const deletedAt = new Date().toISOString()
  db.prepare('UPDATE artworks SET deleted_at = ?, updated_at = ? WHERE id = ?').run(
    deletedAt,
    deletedAt,
    artworkId
  )
  return { artworkId, deletedAt }
}
