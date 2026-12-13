import { lstatSync } from 'node:fs'
import { extname } from 'node:path'
import type { MediaVariant } from '../../../shared/contracts/media'
import type { DatabaseHandle } from '../database/connection'
import { resolveInsideVault, type VaultLayout } from '../vault/paths'

export const MEDIA_VARIANTS: readonly MediaVariant[] = [
  'thumbnail',
  'display',
  'avatar',
  'artwork_preview',
  'original'
]

/** 只按文件扩展名映射白名单 MIME；数据库里的 mime 不作为信任来源。 */
const MIME_BY_EXTENSION: Readonly<Record<string, string>> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp'
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** 派生视图缺失时的回退顺序；原图永远是最后兜底。 */
const VARIANT_FALLBACKS: Readonly<Record<MediaVariant, readonly MediaVariant[]>> = {
  avatar: ['avatar', 'original'],
  thumbnail: ['thumbnail', 'display', 'original'],
  display: ['display', 'original'],
  artwork_preview: ['artwork_preview', 'display', 'original'],
  original: ['original']
}

export interface ResolvedMediaRequest {
  mediaId: string
  variant: MediaVariant
  absolutePath: string
  mimeType: string
  byteSize: number
}

export interface ParsedMediaUrl {
  mediaId: string
  variant: MediaVariant
}

/** 只接受 `furstar-media://asset/<mediaId>/<variant>`，任何多余段、查询串或编码路径都拒绝。 */
export function parseMediaUrl(rawUrl: string): ParsedMediaUrl | null {
  let url: URL
  try {
    url = new URL(rawUrl)
  } catch {
    return null
  }
  if (url.protocol !== 'furstar-media:') return null
  if (url.hostname !== 'asset') return null
  if (url.search || url.hash) return null

  const segments = url.pathname.split('/').filter((segment) => segment.length > 0)
  if (segments.length !== 2) return null

  const [mediaId, variant] = segments
  if (!UUID_PATTERN.test(mediaId)) return null
  if (!MEDIA_VARIANTS.includes(variant as MediaVariant)) return null

  return { mediaId, variant: variant as MediaVariant }
}

function mimeFor(storageKey: string): string | null {
  return MIME_BY_EXTENSION[extname(storageKey).toLowerCase()] ?? null
}

function resolveVariantStorageKey(
  db: DatabaseHandle,
  mediaId: string,
  variant: MediaVariant
): string | null {
  if (variant === 'original') {
    const row = db
      .prepare("SELECT storage_key FROM media_assets WHERE id = ? AND status = 'active'")
      .get(mediaId) as { storage_key: string } | undefined
    return row?.storage_key ?? null
  }

  const row = db
    .prepare(
      `SELECT storage_key FROM media_derivatives
       WHERE media_id = ? AND kind = ?
       ORDER BY generator_version DESC
       LIMIT 1`
    )
    .get(mediaId, variant) as { storage_key: string } | undefined
  return row?.storage_key ?? null
}

/**
 * 协议解析纯函数：资料库未打开、URL 非法、ID/variant 未知、文件缺失或为符号链接、
 * MIME 不在白名单时一律返回 null，由调用方统一回 404。
 */
export function resolveMediaRequest(
  db: DatabaseHandle | null,
  layout: VaultLayout | null,
  rawUrl: string
): ResolvedMediaRequest | null {
  if (!db || !layout) return null

  const parsed = parseMediaUrl(rawUrl)
  if (!parsed) return null

  const asset = db
    .prepare("SELECT id FROM media_assets WHERE id = ? AND status = 'active'")
    .get(parsed.mediaId) as { id: string } | undefined
  if (!asset) return null

  for (const variant of VARIANT_FALLBACKS[parsed.variant]) {
    const storageKey = resolveVariantStorageKey(db, parsed.mediaId, variant)
    if (!storageKey) continue

    const mimeType = mimeFor(storageKey)
    if (!mimeType) return null

    let absolutePath: string
    try {
      absolutePath = resolveInsideVault(layout, storageKey)
    } catch {
      return null
    }

    let stats
    try {
      stats = lstatSync(absolutePath)
    } catch {
      continue
    }
    if (stats.isSymbolicLink() || !stats.isFile()) return null

    return {
      mediaId: parsed.mediaId,
      variant,
      absolutePath,
      mimeType,
      byteSize: stats.size
    }
  }

  return null
}
