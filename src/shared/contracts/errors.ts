export const ERROR_CODES = {
  validationFailed: 'VALIDATION_FAILED',
  notFound: 'NOT_FOUND',
  conflict: 'CONFLICT',
  capacityExceeded: 'CAPACITY_EXCEEDED',
  placementConflict: 'PLACEMENT_CONFLICT',
  realmMismatch: 'REALM_MISMATCH',
  placeNotAllowed: 'PLACE_NOT_ALLOWED',
  coordinateInvalid: 'COORDINATE_INVALID',
  vaultLocked: 'VAULT_LOCKED',
  vaultNotFound: 'VAULT_NOT_FOUND',
  vaultInvalid: 'VAULT_INVALID',
  vaultProtected: 'VAULT_PROTECTED',
  unsupportedMedia: 'UNSUPPORTED_MEDIA',
  databaseError: 'DATABASE_ERROR',
  migrationRequired: 'MIGRATION_REQUIRED',
  backupFailed: 'BACKUP_FAILED',
  restoreFailed: 'RESTORE_FAILED',
  networkForbidden: 'NETWORK_FORBIDDEN',
  internal: 'INTERNAL'
} as const

export type FurstarErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES]

export const ERROR_MESSAGES_ZH: Readonly<Record<FurstarErrorCode, string>> = {
  VALIDATION_FAILED: '输入内容不符合要求。',
  NOT_FOUND: '没有找到对应的资料。',
  CONFLICT: '资料已被修改，请刷新后重试。',
  CAPACITY_EXCEEDED: '这个地点已经达到角色数量上限。',
  PLACEMENT_CONFLICT: '这个角色已经有一个当前位置。',
  REALM_MISMATCH: '角色不能移动到当前宇宙层。',
  PLACE_NOT_ALLOWED: '这个地点不允许创建或放置角色。',
  COORDINATE_INVALID: '坐标超出允许范围。',
  VAULT_LOCKED: '资料库正在被另一个窗口使用。',
  VAULT_NOT_FOUND: '没有找到资料库。',
  VAULT_INVALID: '资料库格式无效或已损坏。',
  VAULT_PROTECTED: '当前运行模式不允许访问这个资料库。',
  UNSUPPORTED_MEDIA: '不支持这个文件格式。',
  DATABASE_ERROR: '数据库操作失败。',
  MIGRATION_REQUIRED: '数据库需要升级，请先备份。',
  BACKUP_FAILED: '备份失败。',
  RESTORE_FAILED: '恢复失败。',
  NETWORK_FORBIDDEN: 'Furstar 是离线应用，不允许网络访问。',
  INTERNAL: '发生了未预期的错误。'
}

export interface FurstarError {
  code: FurstarErrorCode
  message: string
  details?: unknown
}

export type ApiResult<T> =
  { ok: true; data: T; revision?: string } | { ok: false; error: FurstarError }

export function isApiFailure<T>(
  result: ApiResult<T>
): result is { ok: false; error: FurstarError } {
  return result.ok === false
}
