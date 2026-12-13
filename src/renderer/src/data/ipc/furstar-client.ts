import {
  ERROR_CODES,
  ERROR_MESSAGES_ZH,
  type ApiResult,
  type FurstarApi,
  type FurstarErrorCode
} from '@shared/contracts'

/**
 * 渲染层唯一的数据访问入口支撑：
 * - 只读取 window.furstar 返回的 ApiResult 信封；
 * - 失败统一转换为 ArchiveError（稳定错误码 + 中文文案）；
 * - 不把堆栈、SQL 或绝对路径继续向上传递。
 */
export class ArchiveError extends Error {
  readonly code: FurstarErrorCode

  constructor(code: FurstarErrorCode, message?: string) {
    const safeMessage = message?.trim() ? message.trim() : ERROR_MESSAGES_ZH[code]
    super(safeMessage)
    this.name = 'ArchiveError'
    this.code = code
  }
}

export function getFurstarApi(): FurstarApi | null {
  if (typeof window === 'undefined') return null
  return window.furstar ?? null
}

export function hasDataApi(): boolean {
  const api = getFurstarApi()
  return Boolean(api && api.character && api.realm && api.place)
}

export function requireFurstarApi(): FurstarApi {
  const api = getFurstarApi()
  if (!api) {
    throw new ArchiveError(ERROR_CODES.internal, '当前环境没有可用的资料库接口。')
  }
  return api
}

/** 解开 ApiResult；失败时抛 ArchiveError，绝不返回 undefined。 */
export function unwrapResult<T>(result: ApiResult<T>): T {
  if (!result.ok) {
    throw new ArchiveError(result.error.code, result.error.message)
  }
  return result.data
}

export function toArchiveError(error: unknown): ArchiveError {
  if (error instanceof ArchiveError) return error
  return new ArchiveError(ERROR_CODES.internal)
}

/** 用于界面的错误摘要：中文消息 + 稳定错误码，不含技术细节。 */
export function describeArchiveError(error: unknown): { message: string; code: FurstarErrorCode } {
  const archiveError = toArchiveError(error)
  return { message: archiveError.message, code: archiveError.code }
}

/** 只保留路径末两级，避免在界面暴露完整绝对路径。 */
export function shortVaultLabel(vaultPath: string): string {
  const segments = vaultPath.split(/[\\/]/).filter(Boolean)
  if (segments.length === 0) return '资料库'
  return segments.slice(-2).join('/')
}
