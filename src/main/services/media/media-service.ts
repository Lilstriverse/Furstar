import { createHash, randomUUID } from 'node:crypto'
import {
  chmodSync,
  copyFileSync,
  constants as fsConstants,
  mkdirSync,
  readFileSync,
  statSync
} from 'node:fs'
import { basename, dirname, extname } from 'node:path'
import sharp, { type Metadata } from 'sharp'
import type { MediaAsset, MediaDerivative } from '../../../shared/contracts/media'
import { ServiceError } from '../../errors'
import type { DatabaseHandle } from '../database/connection'
import { assertMediaSourceAllowed, resolveInsideVault } from '../vault/paths'
import type { VaultService } from '../vault/vault-service'

const MAX_BYTES = 50 * 1024 * 1024
const MAX_DIMENSION = 20000

const DERIVATIVE_SPECS = [
  { kind: 'avatar', size: 256, fit: 'cover' },
  { kind: 'thumbnail', size: 320, fit: 'inside' },
  { kind: 'display', size: 1600, fit: 'inside' },
  { kind: 'artwork_preview', size: 1024, fit: 'inside' }
] as const

interface DetectedType {
  mimeType: string
  extension: string
}

function detectImageType(bytes: Buffer): DetectedType | null {
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { mimeType: 'image/png', extension: 'png' }
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mimeType: 'image/jpeg', extension: 'jpg' }
  }
  if (bytes.length >= 6) {
    const header = bytes.subarray(0, 6).toString('ascii')
    if (header === 'GIF87a' || header === 'GIF89a') {
      return { mimeType: 'image/gif', extension: 'gif' }
    }
  }
  if (
    bytes.length >= 12 &&
    bytes.subarray(0, 4).toString('ascii') === 'RIFF' &&
    bytes.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mimeType: 'image/webp', extension: 'webp' }
  }
  return null
}

function looksLikeSvg(bytes: Buffer, filename: string): boolean {
  if (extname(filename).toLowerCase() === '.svg') return true
  const head = bytes.subarray(0, 512).toString('utf8').trimStart().toLowerCase()
  return head.startsWith('<svg') || (head.startsWith('<?xml') && head.includes('<svg'))
}

export interface MediaImportResult {
  asset: MediaAsset
  derivatives: MediaDerivative[]
}

export class MediaService {
  private readonly vault: VaultService

  constructor(vault: VaultService) {
    this.vault = vault
  }

  async importImage(sourcePath: string): Promise<MediaImportResult> {
    const source = assertMediaSourceAllowed(sourcePath)
    const stats = statSync(source)
    if (stats.size <= 0 || stats.size > MAX_BYTES) {
      throw new ServiceError('UNSUPPORTED_MEDIA', '图片文件大小超出允许范围。')
    }

    const bytes = readFileSync(source)
    if (looksLikeSvg(bytes, source)) {
      throw new ServiceError('UNSUPPORTED_MEDIA', '不支持 SVG。')
    }
    const detected = detectImageType(bytes)
    if (!detected) {
      throw new ServiceError('UNSUPPORTED_MEDIA', '无法识别图片文件签名。')
    }

    const sha256 = createHash('sha256').update(bytes).digest('hex')
    const db = this.vault.database
    const existing = db.prepare('SELECT * FROM media_assets WHERE sha256 = ?').get(sha256) as
      MediaAssetRow | undefined
    if (existing) {
      return { asset: mapMediaAsset(existing), derivatives: this.getDerivatives(db, existing.id) }
    }

    let metadata: Metadata
    try {
      metadata = await sharp(bytes).metadata()
    } catch {
      throw new ServiceError('UNSUPPORTED_MEDIA', '图片解码失败。')
    }
    const width = metadata.width ?? 0
    const height = metadata.height ?? 0
    if (width <= 0 || height <= 0 || width > MAX_DIMENSION || height > MAX_DIMENSION) {
      throw new ServiceError('UNSUPPORTED_MEDIA', '图片尺寸超出允许范围。')
    }

    const layout = this.vault.vaultLayout
    const id = randomUUID()
    const storageKey = `media/originals/${sha256.slice(0, 2)}/${sha256.slice(2, 4)}/${id}.${detected.extension}`
    const originalPath = resolveInsideVault(layout, storageKey)
    mkdirSync(dirname(originalPath), { recursive: true })
    try {
      copyFileSync(source, originalPath, fsConstants.COPYFILE_EXCL)
      chmodSync(originalPath, 0o444)
    } catch {
      throw new ServiceError('UNSUPPORTED_MEDIA', '无法把原图复制到资料库。')
    }

    const derivatives = await this.generateDerivatives(id, bytes)
    const now = new Date().toISOString()

    const insertAsset = db.prepare(
      `INSERT INTO media_assets (
         id, sha256, original_filename, mime_type, byte_size, width, height,
         storage_key, status, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)`
    )
    const insertDerivative = db.prepare(
      `INSERT INTO media_derivatives (
         id, media_id, kind, storage_key, width, height, generator_version, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, 1, ?)`
    )

    db.transaction(() => {
      insertAsset.run(
        id,
        sha256,
        basename(source),
        detected.mimeType,
        stats.size,
        width,
        height,
        storageKey,
        now
      )
      for (const derivative of derivatives) {
        insertDerivative.run(
          derivative.id,
          id,
          derivative.kind,
          derivative.storageKey,
          derivative.width,
          derivative.height,
          now
        )
      }
    })()

    return {
      asset: {
        id,
        sha256,
        originalFilename: basename(source),
        mimeType: detected.mimeType,
        byteSize: stats.size,
        width,
        height,
        storageKey,
        status: 'active',
        createdAt: now
      },
      derivatives
    }
  }

  resolveMediaPath(storageKey: string): string {
    return resolveInsideVault(this.vault.vaultLayout, storageKey)
  }

  private getDerivatives(db: DatabaseHandle, mediaId: string): MediaDerivative[] {
    const rows = db
      .prepare('SELECT * FROM media_derivatives WHERE media_id = ? ORDER BY kind')
      .all(mediaId) as unknown as MediaDerivativeRow[]
    return rows.map(mapDerivative)
  }

  private async generateDerivatives(mediaId: string, bytes: Buffer): Promise<MediaDerivative[]> {
    const layout = this.vault.vaultLayout
    const derivatives: MediaDerivative[] = []

    for (const spec of DERIVATIVE_SPECS) {
      const id = randomUUID()
      const storageKey = `media/derived/${spec.kind}/${mediaId}-${spec.kind}.webp`
      const targetPath = resolveInsideVault(layout, storageKey)
      mkdirSync(dirname(targetPath), { recursive: true })

      const info = await sharp(bytes)
        .rotate()
        .resize({ width: spec.size, height: spec.size, fit: spec.fit, withoutEnlargement: true })
        .webp({ quality: 82 })
        .toFile(targetPath)

      derivatives.push({
        id,
        mediaId,
        kind: spec.kind,
        storageKey,
        width: info.width,
        height: info.height,
        generatorVersion: 1
      })
    }

    return derivatives
  }
}

interface MediaAssetRow {
  id: string
  sha256: string
  original_filename: string
  mime_type: string
  byte_size: number
  width: number | null
  height: number | null
  storage_key: string
  status: string
  created_at: string
}

interface MediaDerivativeRow {
  id: string
  media_id: string
  kind: string
  storage_key: string
  width: number
  height: number
  generator_version: number
}

function mapMediaAsset(row: MediaAssetRow): MediaAsset {
  return {
    id: row.id,
    sha256: row.sha256,
    originalFilename: row.original_filename,
    mimeType: row.mime_type,
    byteSize: row.byte_size,
    width: row.width,
    height: row.height,
    storageKey: row.storage_key,
    status: row.status as MediaAsset['status'],
    createdAt: row.created_at
  }
}

function mapDerivative(row: MediaDerivativeRow): MediaDerivative {
  return {
    id: row.id,
    mediaId: row.media_id,
    kind: row.kind as MediaDerivative['kind'],
    storageKey: row.storage_key,
    width: row.width,
    height: row.height,
    generatorVersion: row.generator_version
  }
}
