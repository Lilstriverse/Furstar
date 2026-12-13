import { createHash } from 'node:crypto'
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync
} from 'node:fs'
import { basename, dirname, join, relative, sep } from 'node:path'
import { z } from 'zod'
import { VAULT_FORMAT_VERSION } from '../../../shared/contracts/constants'
import { ServiceError } from '../../errors'
import type { DatabaseHandle } from '../database/connection'
import { currentSchemaVersion } from '../database/migration-runner'
import type { VaultLayout } from '../vault/paths'

export interface ExportManifest {
  kind: 'full_export'
  appVersion: string
  exportName: string
  vaultId: string
  vaultName: string
  formatVersion: number
  schemaVersion: number
  createdAt: string
  fileCount: number
  totalBytes: number
  databaseFile: string
}

export interface ChecksumEntry {
  path: string
  sha256: string
  bytes: number
}

export interface ChecksumsFile {
  algorithm: 'sha256'
  files: ChecksumEntry[]
}

export interface FullExportResult {
  exportDirectory: string
  manifestPath: string
  manifest: ExportManifest
}

const exportManifestSchema = z.object({
  kind: z.literal('full_export'),
  appVersion: z.string().min(1),
  exportName: z.string().min(1),
  vaultId: z.string().min(1),
  vaultName: z.string().min(1),
  formatVersion: z.number().int().min(1),
  schemaVersion: z.number().int().min(0),
  createdAt: z.string().min(1),
  fileCount: z.number().int().min(0),
  totalBytes: z.number().int().min(0),
  databaseFile: z.string().min(1)
})

const checksumsSchema = z.object({
  algorithm: z.literal('sha256'),
  files: z.array(
    z.object({
      path: z.string().min(1),
      sha256: z.string().length(64),
      bytes: z.number().int().min(0)
    })
  )
})

function sha256File(path: string): string {
  return createHash('sha256').update(readFileSync(path)).digest('hex')
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

/** `Furstar_Export_YYYY-MM-DD_HHmmss`（本地时间，便于用户辨认）。 */
export function exportDirectoryName(date: Date): string {
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
  const time = `${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`
  return `Furstar_Export_${day}_${time}`
}

function walkFiles(root: string): string[] {
  if (!existsSync(root)) return []
  const files: string[] = []
  const visit = (directory: string): void => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      if (entry.isSymbolicLink()) continue
      const full = join(directory, entry.name)
      if (entry.isDirectory()) visit(full)
      else if (entry.isFile()) files.push(full)
    }
  }
  visit(root)
  return files.sort()
}

function copyTree(source: string, destination: string): void {
  for (const file of walkFiles(source)) {
    const target = join(destination, relative(source, file))
    mkdirSync(dirname(target), { recursive: true })
    copyFileSync(file, target)
  }
}

function toPosix(relativePath: string): string {
  return relativePath.split(sep).join('/')
}

function uniqueExportDirectory(exportsRoot: string, baseName: string): string {
  mkdirSync(exportsRoot, { recursive: true })
  let candidate = join(exportsRoot, baseName)
  let suffix = 2
  while (existsSync(candidate) && readdirSync(candidate).length > 0) {
    candidate = join(exportsRoot, `${baseName}-${suffix}`)
    suffix += 1
  }
  return candidate
}

/**
 * 完整导出：目录包 + 逐文件 SHA-256，不压缩、不新增依赖。
 * 结构：manifest.json / database/furstar.sqlite3 / media/** / checksums.json
 */
export function createFullExport(
  db: DatabaseHandle,
  layout: VaultLayout,
  options: { appVersion: string; vaultId: string; vaultName: string; now?: Date }
): FullExportResult {
  if (db.inTransaction) {
    throw new ServiceError('BACKUP_FAILED', '不能在事务中导出资料库。')
  }

  const now = options.now ?? new Date()
  const exportDirectory = uniqueExportDirectory(layout.exports, exportDirectoryName(now))
  const databaseDirectory = join(exportDirectory, 'database')
  const mediaDirectory = join(exportDirectory, 'media')
  mkdirSync(databaseDirectory, { recursive: true })
  mkdirSync(mediaDirectory, { recursive: true })

  const databasePath = join(databaseDirectory, 'furstar.sqlite3')
  try {
    db.prepare('VACUUM INTO ?').run(databasePath)
  } catch {
    throw new ServiceError('BACKUP_FAILED', '导出数据库快照失败。')
  }

  copyTree(join(layout.root, 'media'), mediaDirectory)

  const manifestPath = join(exportDirectory, 'manifest.json')
  const manifest: ExportManifest = {
    kind: 'full_export',
    appVersion: options.appVersion,
    exportName: basename(exportDirectory),
    vaultId: options.vaultId,
    vaultName: options.vaultName,
    formatVersion: VAULT_FORMAT_VERSION,
    schemaVersion: currentSchemaVersion(db),
    createdAt: now.toISOString(),
    fileCount: 0,
    totalBytes: 0,
    databaseFile: 'database/furstar.sqlite3'
  }
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8')

  // manifest.json 描述其他文件，因此不进入自身的 checksums。
  const files: ChecksumEntry[] = walkFiles(exportDirectory)
    .filter((file) => basename(file) !== 'manifest.json')
    .map((file) => {
      const stats = statSync(file)
      return {
        path: toPosix(relative(exportDirectory, file)),
        sha256: sha256File(file),
        bytes: stats.size
      }
    })
  const checksums: ChecksumsFile = { algorithm: 'sha256', files }
  writeFileSync(join(exportDirectory, 'checksums.json'), JSON.stringify(checksums, null, 2), 'utf8')

  manifest.fileCount = files.length
  manifest.totalBytes = files.reduce((sum, entry) => sum + entry.bytes, 0)
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8')

  return { exportDirectory, manifestPath, manifest }
}

export interface LoadedExportPackage {
  exportDirectory: string
  databasePath: string
  manifest: ExportManifest
  totalBytes: number
  fileCount: number
  warnings: string[]
}

/** 读取导出目录并校验 manifest + checksums；任何不一致都抛 RESTORE_FAILED。 */
export function loadExportPackage(exportDirectory: string): LoadedExportPackage {
  const manifestPath = join(exportDirectory, 'manifest.json')
  let parsedManifest: unknown
  try {
    parsedManifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as unknown
  } catch {
    throw new ServiceError('RESTORE_FAILED', '导出包缺少 manifest.json。')
  }
  const manifestResult = exportManifestSchema.safeParse(parsedManifest)
  if (!manifestResult.success) {
    throw new ServiceError('RESTORE_FAILED', '导出包 manifest.json 格式无效。')
  }
  const manifest = manifestResult.data

  let parsedChecksums: unknown
  try {
    parsedChecksums = JSON.parse(readFileSync(join(exportDirectory, 'checksums.json'), 'utf8'))
  } catch {
    throw new ServiceError('RESTORE_FAILED', '导出包缺少 checksums.json。')
  }
  const checksumsResult = checksumsSchema.safeParse(parsedChecksums)
  if (!checksumsResult.success) {
    throw new ServiceError('RESTORE_FAILED', '导出包 checksums.json 格式无效。')
  }

  const warnings: string[] = []
  if (manifest.formatVersion > VAULT_FORMAT_VERSION) {
    throw new ServiceError('RESTORE_FAILED', '导出包的资料库格式版本高于当前程序。')
  }
  if (manifest.fileCount !== checksumsResult.data.files.length) {
    throw new ServiceError('RESTORE_FAILED', '导出包清单与校验文件数量不一致。')
  }
  const checksumBytes = checksumsResult.data.files.reduce((sum, entry) => sum + entry.bytes, 0)
  if (manifest.totalBytes !== checksumBytes) {
    throw new ServiceError('RESTORE_FAILED', '导出包清单与校验文件总大小不一致。')
  }

  for (const entry of checksumsResult.data.files) {
    if (entry.path.includes('..') || entry.path.startsWith('/')) {
      throw new ServiceError('RESTORE_FAILED', '导出包包含非法文件路径。')
    }
    const target = join(exportDirectory, ...entry.path.split('/'))
    if (!existsSync(target)) {
      throw new ServiceError('RESTORE_FAILED', '导出包文件缺失，无法恢复。')
    }
    const stats = statSync(target)
    if (stats.size !== entry.bytes || sha256File(target) !== entry.sha256) {
      throw new ServiceError('RESTORE_FAILED', '导出包校验值不一致，可能已损坏。')
    }
  }

  const databasePath = join(exportDirectory, ...manifest.databaseFile.split('/'))
  if (!existsSync(databasePath)) {
    throw new ServiceError('RESTORE_FAILED', '导出包缺少数据库文件。')
  }

  const known = new Set(checksumsResult.data.files.map((entry) => entry.path))
  const extras = walkFiles(exportDirectory)
    .map((file) => toPosix(relative(exportDirectory, file)))
    .filter((path) => path !== 'checksums.json' && path !== 'manifest.json' && !known.has(path))
  if (extras.length > 0) {
    warnings.push(`导出包包含 ${extras.length} 个未列入校验的文件，已忽略。`)
  }

  return {
    exportDirectory,
    databasePath,
    manifest,
    totalBytes: manifest.totalBytes,
    fileCount: manifest.fileCount,
    warnings
  }
}

/** 把导出包中的媒体目录复制到恢复目标。 */
export function restoreExportMedia(exportDirectory: string, targetMediaRoot: string): void {
  copyTree(join(exportDirectory, 'media'), targetMediaRoot)
}
