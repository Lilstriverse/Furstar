import { randomUUID } from 'node:crypto'
import type { Artist } from '../../../../shared/contracts/artwork'
import type { CreateArtistInput, UpdateArtistInput } from '../../../../shared/contracts/inputs'
import { ServiceError, validationError } from '../../../errors'
import type { DatabaseHandle } from '../connection'
import { assertPatchNotEmpty } from './archive-guards'
import { mapArtist, type ArtistRow } from './mappers'

function getArtistRow(db: DatabaseHandle, artistId: string): ArtistRow | null {
  const row = db.prepare('SELECT * FROM artists WHERE id = ?').get(artistId) as
    ArtistRow | undefined
  return row ?? null
}

export function getRequiredArtist(db: DatabaseHandle, artistId: string): Artist {
  const row = getArtistRow(db, artistId)
  if (!row) throw new ServiceError('NOT_FOUND', '没有找到对应的画师。')
  return mapArtist(row)
}

export function listArtists(db: DatabaseHandle): Artist[] {
  const rows = db
    .prepare('SELECT * FROM artists ORDER BY name COLLATE NOCASE ASC, created_at ASC, id ASC')
    .all() as unknown as ArtistRow[]
  return rows.map(mapArtist)
}

export function createArtist(db: DatabaseHandle, input: CreateArtistInput): Artist {
  if (input.name.trim().length === 0) {
    throw validationError([{ path: 'name', message: '画师名称不能为空。' }])
  }
  const id = randomUUID()
  const now = new Date().toISOString()
  db.prepare(
    `INSERT INTO artists (id, name, contact, notes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(id, input.name, input.contact ?? null, input.notes ?? null, now, now)
  const row = getArtistRow(db, id)
  if (!row) throw new ServiceError('INTERNAL', '画师创建后读取失败。')
  return mapArtist(row)
}

export function updateArtist(db: DatabaseHandle, input: UpdateArtistInput): Artist {
  assertPatchNotEmpty(input.patch)
  getRequiredArtist(db, input.artistId)
  if (input.patch.name !== undefined && input.patch.name.trim().length === 0) {
    throw validationError([{ path: 'patch.name', message: '画师名称不能为空。' }])
  }

  const patch = input.patch
  const assignments: string[] = []
  const values: unknown[] = []

  if (patch.name !== undefined) {
    assignments.push('name = ?')
    values.push(patch.name)
  }
  if (patch.contact !== undefined) {
    assignments.push('contact = ?')
    values.push(patch.contact)
  }
  if (patch.notes !== undefined) {
    assignments.push('notes = ?')
    values.push(patch.notes)
  }

  assignments.push('updated_at = ?')
  values.push(new Date().toISOString(), input.artistId)
  db.prepare(`UPDATE artists SET ${assignments.join(', ')} WHERE id = ?`).run(...values)
  return getRequiredArtist(db, input.artistId)
}
