import { lstatSync, mkdirSync, realpathSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, dirname, isAbsolute, join, resolve, sep } from 'node:path'
import { ServiceError } from '../../errors'

export const REAL_VAULT_PATH =
  process.env.FURSTAR_REAL_VAULT_PATH ?? join(homedir(), 'FurstarVault')

export const TEST_VAULT_ROOT =
  process.env.FURSTAR_TEST_VAULT_ROOT ?? join(homedir(), 'FurstarTestVault')

export interface VaultLayout {
  root: string
  manifest: string
  databaseDir: string
  database: string
  mediaOriginals: string
  mediaDerived: string
  mediaArtwork: string
  audioImported: string
  backupsDatabase: string
  backupsFull: string
  exports: string
  logs: string
}

/**
 * 运行模式由主进程在启动时注入；测试与纯 Node 环境默认按开发模式处理。
 * 只有 `app.isPackaged === true` 的正式包才能放开真实资料库。
 */
let packagedRuntime = false

export function configureVaultAccess(options: { packaged: boolean }): void {
  packagedRuntime = options.packaged === true
}

/** `FURSTAR_FORCE_TEST_VAULT=1` 只能单向收紧，任何模式都不能用它放开。 */
export function isForceTestVault(): boolean {
  return process.env['FURSTAR_FORCE_TEST_VAULT'] === '1'
}

export function isPackagedMode(): boolean {
  return packagedRuntime && !isForceTestVault()
}

export function vaultAccessMode(): 'development' | 'production' {
  return isPackagedMode() ? 'production' : 'development'
}

function isInside(parent: string, candidate: string): boolean {
  return candidate === parent || candidate.startsWith(`${parent}${sep}`)
}

function validateAbsolute(input: string): string {
  const source = input.trim()
  if (!source || source.includes('\0')) {
    throw new ServiceError('VAULT_INVALID', '资料库路径无效。')
  }
  if (!isAbsolute(source)) {
    throw new ServiceError('VAULT_INVALID', '资料库路径必须是绝对路径。')
  }
  if (source.split(/[\\/]/).includes('..')) {
    throw new ServiceError('VAULT_INVALID', '资料库路径不能包含 ..。')
  }
  return resolve(source)
}

/**
 * 解析符号链接与不存在的末级路径，得到真实绝对路径。
 * 不存在的路径会沿父目录回溯，避免用未创建的目录绕过符号链接检查。
 */
function canonicalize(target: string): string {
  let current = target
  const tail: string[] = []
  for (;;) {
    try {
      const real = realpathSync(current)
      return tail.length > 0 ? join(real, ...tail.reverse()) : real
    } catch {
      const parent = dirname(current)
      if (parent === current) return target
      tail.push(basename(current))
      current = parent
    }
  }
}

/**
 * 所有资料库路径的唯一守卫：vault.open / vault.create / backup.restore 目标共用。
 *
 * - 开发模式（或 FURSTAR_FORCE_TEST_VAULT=1）：只允许 FurstarTestVault。
 * - 正式包：允许用户通过系统选择器选择其他目录，但仍拒绝相对路径、`..`、`\0` 与根目录。
 */
export function assertVaultAccessAllowed(input: string): string {
  const resolved = validateAbsolute(input)

  // 开发模式先做纯字符串判定：绝不 stat/realpath 真实资料库路径。
  if (!isPackagedMode() && !isInside(TEST_VAULT_ROOT, resolved)) {
    throw new ServiceError('VAULT_PROTECTED')
  }

  const canonical = canonicalize(resolved)
  if (canonical === sep) {
    throw new ServiceError('VAULT_INVALID', '资料库路径不能是磁盘根目录。')
  }
  if (!isPackagedMode() && !isInside(TEST_VAULT_ROOT, canonical)) {
    throw new ServiceError('VAULT_PROTECTED')
  }

  return canonical
}

/**
 * 导入源路径守卫：源文件必须在允许范围内，且永远不能来自真实资料库。
 * 符号链接在源文件层直接拒绝。
 */
function assertImportSourceAllowed(input: string, notFoundMessage: string): string {
  const resolved = validateAbsolute(input)

  // 开发模式先做纯字符串判定，避免对真实资料库路径做任何文件系统调用。
  if (!isPackagedMode() && !isInside(TEST_VAULT_ROOT, resolved)) {
    throw new ServiceError('VAULT_PROTECTED')
  }

  let stats
  try {
    stats = lstatSync(resolved)
  } catch {
    throw new ServiceError('NOT_FOUND', notFoundMessage)
  }
  if (stats.isSymbolicLink() || !stats.isFile()) {
    throw new ServiceError('UNSUPPORTED_MEDIA', '不支持符号链接或非普通文件。')
  }

  const canonical = canonicalize(resolved)
  if (isInside(REAL_VAULT_PATH, resolved) || isInside(REAL_VAULT_PATH, canonical)) {
    throw new ServiceError('VAULT_PROTECTED')
  }
  if (!isPackagedMode() && !isInside(TEST_VAULT_ROOT, canonical)) {
    throw new ServiceError('VAULT_PROTECTED')
  }

  return canonical
}

export function assertMediaSourceAllowed(input: string): string {
  return assertImportSourceAllowed(input, '没有找到要导入的图片。')
}

export function assertAudioSourceAllowed(input: string): string {
  return assertImportSourceAllowed(input, '没有找到要导入的音频。')
}

/** 兼容旧调用点：资料库根路径一律经过统一守卫。 */
export function normalizeVaultPath(input: string): string {
  return assertVaultAccessAllowed(input)
}

/** 选择器默认目录：开发模式固定在 FurstarTestVault，正式包使用用户目录。 */
export function vaultPickerDefaultPath(packaged: boolean, documentsPath: string): string {
  return packaged ? documentsPath : TEST_VAULT_ROOT
}

export function imagePickerDefaultPath(packaged: boolean, picturesPath: string): string {
  return packaged ? picturesPath : TEST_VAULT_ROOT
}

/** 备份源等只读路径：只做绝对路径与穿越检查，不施加资料库访问策略。 */
export function normalizeAbsolutePath(input: string): string {
  return validateAbsolute(input)
}

export function isTestVaultPath(root: string): boolean {
  return isInside(TEST_VAULT_ROOT, resolve(root))
}

export function isRealVaultPath(target: string): boolean {
  return isInside(REAL_VAULT_PATH, canonicalize(resolve(target)))
}

export function vaultLayout(root: string): VaultLayout {
  return {
    root,
    manifest: join(root, 'vault.json'),
    databaseDir: join(root, 'db'),
    database: join(root, 'db', 'furstar.sqlite3'),
    mediaOriginals: join(root, 'media', 'originals'),
    mediaDerived: join(root, 'media', 'derived'),
    mediaArtwork: join(root, 'media', 'artwork'),
    audioImported: join(root, 'audio', 'imported'),
    backupsDatabase: join(root, 'backups', 'database'),
    backupsFull: join(root, 'backups', 'full'),
    exports: join(root, 'exports'),
    logs: join(root, 'logs')
  }
}

export function ensureVaultLayout(root: string): VaultLayout {
  const layout = vaultLayout(root)
  for (const directory of [
    layout.databaseDir,
    layout.mediaOriginals,
    layout.mediaDerived,
    layout.mediaArtwork,
    layout.audioImported,
    layout.backupsDatabase,
    layout.backupsFull,
    layout.exports,
    layout.logs
  ]) {
    mkdirSync(directory, { recursive: true })
  }
  return layout
}

/** 确保资料库内的相对路径没有逃逸到资料库之外。 */
export function resolveInsideVault(layout: VaultLayout, relativePath: string): string {
  if (!relativePath || relativePath.includes('\0') || isAbsolute(relativePath)) {
    throw new ServiceError('VAULT_INVALID', '资料库内的路径必须是相对路径。')
  }
  if (relativePath.split(/[\\/]/).includes('..')) {
    throw new ServiceError('VAULT_INVALID', '资料库路径不能包含 ..。')
  }
  const resolved = resolve(layout.root, relativePath)
  if (!isInside(layout.root, resolved)) {
    throw new ServiceError('VAULT_INVALID', '路径超出资料库范围。')
  }
  return resolved
}
