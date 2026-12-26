import { randomUUID } from 'node:crypto'
import {
  chmodSync,
  closeSync,
  constants as fsConstants,
  copyFileSync,
  lstatSync,
  mkdirSync,
  openSync,
  readSync,
  unlinkSync
} from 'node:fs'
import { dirname, extname } from 'node:path'
import { ServiceError } from '../../errors'
import type { AudioFileStore, ImportedAudioFile } from '../database/repositories/music'
import { assertAudioSourceAllowed, resolveInsideVault } from '../vault/paths'
import type { VaultService } from '../vault/vault-service'

export const AUDIO_EXTENSIONS = ['mp3', 'm4a', 'ogg', 'wav', 'flac'] as const
export type AudioExtension = (typeof AUDIO_EXTENSIONS)[number]

/** 单个音频导入文件上限：200MB。 */
export const MAX_AUDIO_BYTES = 200 * 1024 * 1024

export const AUDIO_MIME_BY_EXTENSION: Readonly<Record<AudioExtension, string>> = {
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  ogg: 'audio/ogg',
  wav: 'audio/wav',
  flac: 'audio/flac'
}

const HEADER_BYTES = 16
const IMPORTED_STORAGE_KEY_PATTERN =
  /^audio\/imported\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(mp3|m4a|ogg|wav|flac)$/i

export function isAudioExtension(value: string): value is AudioExtension {
  return (AUDIO_EXTENSIONS as readonly string[]).includes(value)
}

/** 依据文件头签名识别白名单音频格式；只认内容，不信任扩展名本身。 */
export function detectAudioType(header: Buffer): AudioExtension | null {
  if (header.length >= 4) {
    const magic = header.subarray(0, 4).toString('ascii')
    if (magic === 'OggS') return 'ogg'
    if (magic === 'fLaC') return 'flac'
  }
  if (header.length >= 12) {
    const riff = header.subarray(0, 4).toString('ascii')
    const wave = header.subarray(8, 12).toString('ascii')
    if (riff === 'RIFF' && wave === 'WAVE') return 'wav'
  }
  if (header.length >= 10 && header.subarray(0, 3).toString('ascii') === 'ID3') return 'mp3'
  if (header.length >= 2 && header[0] === 0xff && (header[1] & 0xe0) === 0xe0) {
    // MPEG 音频帧同步；layer 位为 00 的是 ADTS AAC，不属于 mp3。
    if (((header[1] >> 1) & 0x03) !== 0) return 'mp3'
  }
  if (header.length >= 12 && header.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = header.subarray(8, 12).toString('ascii')
    if (['M4A ', 'M4B ', 'mp41', 'mp42', 'isom', 'iso2', 'qt  '].includes(brand)) return 'm4a'
  }
  return null
}

function readHeader(path: string): Buffer {
  const fd = openSync(path, 'r')
  try {
    const buffer = Buffer.alloc(HEADER_BYTES)
    const bytesRead = readSync(fd, buffer, 0, HEADER_BYTES, 0)
    return buffer.subarray(0, bytesRead)
  } finally {
    closeSync(fd)
  }
}

function safeUnlink(path: string): void {
  try {
    unlinkSync(path)
  } catch {
    return
  }
}

/**
 * 音频文件导入服务：只接受经过选择器 gate 放行的源路径，复制进
 * `<vault>/audio/imported/<uuid>.<ext>` 并设为只读，不解析元数据、不联网。
 */
export class MusicService implements AudioFileStore {
  private readonly vault: VaultService

  constructor(vault: VaultService) {
    this.vault = vault
  }

  importAudio(sourcePath: string): ImportedAudioFile {
    const source = assertAudioSourceAllowed(sourcePath)
    const extension = extname(source).slice(1).toLowerCase()
    if (!isAudioExtension(extension)) {
      throw new ServiceError('UNSUPPORTED_MEDIA', '只支持 mp3、m4a、ogg、wav、flac 音频。')
    }

    let stats
    try {
      stats = lstatSync(source)
    } catch {
      throw new ServiceError('NOT_FOUND', '没有找到要导入的音频。')
    }
    if (stats.isSymbolicLink() || !stats.isFile()) {
      throw new ServiceError('UNSUPPORTED_MEDIA', '不支持符号链接或非普通文件。')
    }
    if (stats.size <= 0) {
      throw new ServiceError('UNSUPPORTED_MEDIA', '不支持空音频文件。')
    }
    if (stats.size > MAX_AUDIO_BYTES) {
      throw new ServiceError('UNSUPPORTED_MEDIA', '音频文件不能超过 200MB。')
    }

    const detected = detectAudioType(readHeader(source))
    if (detected !== extension) {
      throw new ServiceError('UNSUPPORTED_MEDIA', '音频文件签名与扩展名不匹配。')
    }

    const layout = this.vault.vaultLayout
    const storageKey = `audio/imported/${randomUUID()}.${extension}`
    const targetPath = resolveInsideVault(layout, storageKey)
    mkdirSync(dirname(targetPath), { recursive: true })

    try {
      copyFileSync(source, targetPath, fsConstants.COPYFILE_EXCL)
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code
      if (code === 'EEXIST') throw new ServiceError('CONFLICT', '音频文件已存在。')
      safeUnlink(targetPath)
      throw new ServiceError('UNSUPPORTED_MEDIA', '无法把音频复制到资料库。')
    }
    try {
      chmodSync(targetPath, 0o444)
    } catch {
      safeUnlink(targetPath)
      throw new ServiceError('UNSUPPORTED_MEDIA', '无法设置音频文件权限。')
    }

    return { storageKey, byteSize: stats.size }
  }

  /** 只允许清理本服务写入的 audio/imported 导入文件；符号链接与目录不触碰。 */
  removeImportedAudio(storageKey: string): void {
    if (!IMPORTED_STORAGE_KEY_PATTERN.test(storageKey)) return

    let absolutePath: string
    try {
      absolutePath = resolveInsideVault(this.vault.vaultLayout, storageKey)
    } catch {
      return
    }

    let stats
    try {
      stats = lstatSync(absolutePath)
    } catch {
      return
    }
    if (stats.isSymbolicLink() || !stats.isFile()) return

    safeUnlink(absolutePath)
  }
}
