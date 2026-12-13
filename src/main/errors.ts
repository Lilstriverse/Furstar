import {
  ERROR_MESSAGES_ZH,
  type FurstarErrorCode,
  type FurstarError
} from '../shared/contracts/errors'

/** 主进程内部错误：只携带稳定错误码和可展示文案，不把堆栈或 SQLite 原文交给 UI。 */
export class ServiceError extends Error {
  readonly code: FurstarErrorCode
  readonly details?: unknown

  constructor(code: FurstarErrorCode, message?: string, details?: unknown) {
    super(message ?? ERROR_MESSAGES_ZH[code])
    this.name = 'FurstarServiceError'
    this.code = code
    this.details = details
  }

  toFailure(): FurstarError {
    return { code: this.code, message: this.message, details: this.details }
  }
}

export function toServiceError(
  error: unknown,
  fallback: FurstarErrorCode = 'INTERNAL'
): ServiceError {
  if (error instanceof ServiceError) return error
  return new ServiceError(fallback)
}

export function isSqliteConstraintError(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error.message.includes('SQLITE_CONSTRAINT') || error.message.includes('UNIQUE constraint'))
  )
}

export function validationError(details?: unknown): ServiceError {
  return new ServiceError('VALIDATION_FAILED', ERROR_MESSAGES_ZH.VALIDATION_FAILED, details)
}

/** IPC 边界的唯一错误出口：稳定错误码 + 中文文案，不泄漏未知异常。 */
export function toFurstarError(error: unknown): FurstarError {
  if (error instanceof ServiceError) {
    const failure = error.toFailure()
    // details 只允许出现在校验失败中，且只包含字段路径与短消息。
    if (failure.code === 'VALIDATION_FAILED' && failure.details !== undefined) {
      return { code: failure.code, message: failure.message, details: failure.details }
    }
    return { code: failure.code, message: failure.message }
  }
  if (isSqliteConstraintError(error)) return new ServiceError('CONFLICT').toFailure()
  return new ServiceError('INTERNAL').toFailure()
}
