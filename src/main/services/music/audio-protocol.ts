import { createReadStream, lstatSync } from 'node:fs'
import { extname, resolve, sep } from 'node:path'
import { Readable } from 'node:stream'
import type { DatabaseHandle } from '../database/connection'
import { resolveInsideVault, type VaultLayout } from '../vault/paths'
import { AUDIO_MIME_BY_EXTENSION, isAudioExtension } from './music-service'

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export interface ParsedAudioUrl {
  trackId: string
}

export interface ResolvedAudioRequest {
  trackId: string
  absolutePath: string
  mimeType: string
  byteSize: number
}

export interface ByteRange {
  start: number
  end: number
}

/** 只接受 `furstar-audio://track/<uuid>`，任何查询串、hash、额外路径段都拒绝。 */
export function parseAudioUrl(rawUrl: string): ParsedAudioUrl | null {
  let url: URL
  try {
    url = new URL(rawUrl)
  } catch {
    return null
  }
  if (url.protocol !== 'furstar-audio:') return null
  if (url.hostname !== 'track') return null
  if (url.search || url.hash) return null

  const segments = url.pathname.split('/').filter((segment) => segment.length > 0)
  if (segments.length !== 1) return null

  const [trackId] = segments
  if (!UUID_PATTERN.test(trackId)) return null
  return { trackId }
}

/**
 * 解析 `bytes=` 单段 Range。语法非法返回 null（忽略 Range 回 200）；
 * 范围越界返回 'unsatisfiable'（回 416）。
 */
export function parseRangeHeader(
  header: string | null | undefined,
  byteSize: number
): ByteRange | 'unsatisfiable' | null {
  if (!header) return null
  const trimmed = header.trim()
  if (!trimmed.startsWith('bytes=')) return null
  const spec = trimmed.slice('bytes='.length).trim()
  if (spec.length === 0 || spec.includes(',')) return null

  const match = /^(\d*)-(\d*)$/.exec(spec)
  if (!match) return null
  const rawStart = match[1]
  const rawEnd = match[2]
  if (rawStart === '' && rawEnd === '') return null
  if (byteSize <= 0) return 'unsatisfiable'

  if (rawStart === '') {
    const suffix = Number(rawEnd)
    if (!Number.isSafeInteger(suffix) || suffix <= 0) return 'unsatisfiable'
    return { start: Math.max(0, byteSize - suffix), end: byteSize - 1 }
  }

  const start = Number(rawStart)
  if (!Number.isSafeInteger(start) || start < 0) return null
  if (start >= byteSize) return 'unsatisfiable'

  if (rawEnd === '') return { start, end: byteSize - 1 }

  const endValue = Number(rawEnd)
  if (!Number.isSafeInteger(endValue) || endValue < start) return null
  return { start, end: Math.min(endValue, byteSize - 1) }
}

function isAudioStorageKey(layout: VaultLayout, storageKey: string): boolean {
  if (!storageKey || storageKey.includes('\0')) return false
  const segments = storageKey.split(/[\\/]/)
  if (segments.length < 2 || segments[0] !== 'audio') return false
  if (segments.some((segment) => segment.length === 0 || segment === '.' || segment === '..')) {
    return false
  }
  const absolutePath = resolveInsideVault(layout, storageKey)
  const audioRoot = resolve(layout.root, 'audio')
  return absolutePath.startsWith(`${audioRoot}${sep}`)
}

/**
 * 协议解析纯函数：资料库未打开、URL 非法、track 未知、storage_key 不在
 * 资料库 audio 目录、扩展名不在白名单、文件缺失或为符号链接时统一返回 null。
 */
export function resolveAudioRequest(
  db: DatabaseHandle | null,
  layout: VaultLayout | null,
  rawUrl: string
): ResolvedAudioRequest | null {
  if (!db || !layout) return null

  const parsed = parseAudioUrl(rawUrl)
  if (!parsed) return null

  const row = db
    .prepare('SELECT id, storage_key FROM audio_tracks WHERE id = ?')
    .get(parsed.trackId) as { id: string; storage_key: string } | undefined
  if (!row) return null

  let absolutePath: string
  try {
    if (!isAudioStorageKey(layout, row.storage_key)) return null
    absolutePath = resolveInsideVault(layout, row.storage_key)
  } catch {
    return null
  }

  const extension = extname(row.storage_key).slice(1).toLowerCase()
  if (!isAudioExtension(extension)) return null
  const mimeType = AUDIO_MIME_BY_EXTENSION[extension]

  let stats
  try {
    stats = lstatSync(absolutePath)
  } catch {
    return null
  }
  if (stats.isSymbolicLink() || !stats.isFile()) return null

  return {
    trackId: parsed.trackId,
    absolutePath,
    mimeType,
    byteSize: stats.size
  }
}

function notFoundResponse(): Response {
  return new Response('Not Found', {
    status: 404,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store'
    }
  })
}

function openRangeStream(
  absolutePath: string,
  start: number,
  end: number,
  length: number
): ReadableStream<Uint8Array> {
  if (length === 0) {
    return new ReadableStream<Uint8Array>({
      start(controller) {
        controller.close()
      }
    })
  }
  const nodeStream = createReadStream(absolutePath, { start, end })
  return Readable.toWeb(nodeStream) as unknown as ReadableStream<Uint8Array>
}

/** 200 / 206 / 416 / 404 统一出口；响应头固定 no-store + nosniff，不暴露路径。 */
export function buildAudioResponse(
  resolved: ResolvedAudioRequest,
  rangeHeader: string | null | undefined
): Response {
  try {
    const stats = lstatSync(resolved.absolutePath)
    if (stats.isSymbolicLink() || !stats.isFile()) return notFoundResponse()
  } catch {
    return notFoundResponse()
  }

  const range = parseRangeHeader(rangeHeader, resolved.byteSize)
  if (range === 'unsatisfiable') {
    return new Response(null, {
      status: 416,
      headers: {
        'Content-Range': `bytes */${resolved.byteSize}`,
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff'
      }
    })
  }

  const start = range ? range.start : 0
  const end = range ? range.end : resolved.byteSize - 1
  const length = resolved.byteSize === 0 ? 0 : end - start + 1

  let body: ReadableStream<Uint8Array>
  try {
    body = openRangeStream(resolved.absolutePath, start, end, length)
  } catch {
    return notFoundResponse()
  }

  const headers = {
    'Content-Type': resolved.mimeType,
    'Content-Length': String(length),
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  }
  if (range) {
    return new Response(body, {
      status: 206,
      headers: { ...headers, 'Content-Range': `bytes ${start}-${end}/${resolved.byteSize}` }
    })
  }
  return new Response(body, { status: 200, headers })
}
