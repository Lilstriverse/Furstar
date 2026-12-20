import { ServiceError, validationError } from '../../../errors'
import type { DatabaseHandle } from '../connection'

const FORBIDDEN_CONTENT_TYPES = new Set(['html', 'raw', 'raw_html', 'iframe', 'script', 'style'])
const FORBIDDEN_CONTENT_KEYS = new Set(['__html', 'dangerouslySetInnerHTML', 'innerHTML'])
const RAW_HTML_PATTERN = /<\s*(script|iframe|object|embed|style|link|meta)\b/i

function findForbiddenContent(node: unknown): string | null {
  if (typeof node === 'string') {
    return RAW_HTML_PATTERN.test(node) ? '故事内容不能包含原始 HTML 或 iframe。' : null
  }
  if (Array.isArray(node)) {
    for (const item of node) {
      const issue = findForbiddenContent(item)
      if (issue) return issue
    }
    return null
  }
  if (node && typeof node === 'object') {
    const record = node as Record<string, unknown>
    if (typeof record.type === 'string' && FORBIDDEN_CONTENT_TYPES.has(record.type.toLowerCase())) {
      return '故事内容包含不允许的富文本节点。'
    }
    for (const [key, value] of Object.entries(record)) {
      if (FORBIDDEN_CONTENT_KEYS.has(key)) return '故事内容包含不允许的字段。'
      const issue = findForbiddenContent(value)
      if (issue) return issue
    }
  }
  return null
}

export function validateStoryContentJson(contentJson: string): void {
  let parsed: unknown
  try {
    parsed = JSON.parse(contentJson)
  } catch {
    throw validationError([{ path: 'contentJson', message: '故事内容必须是合法的受限 JSON。' }])
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw validationError([{ path: 'contentJson', message: '故事内容必须是 JSON 对象。' }])
  }
  const issue = findForbiddenContent(parsed)
  if (issue) {
    throw validationError([{ path: 'contentJson', message: issue }])
  }
}

export function requireActiveCharacter(db: DatabaseHandle, characterId: string): void {
  const row = db
    .prepare('SELECT id FROM characters WHERE id = ? AND deleted_at IS NULL')
    .get(characterId) as { id: string } | undefined
  if (!row) throw new ServiceError('NOT_FOUND', '没有找到对应的角色。')
}

export function requireActiveMedia(db: DatabaseHandle, mediaId: string): void {
  const row = db
    .prepare("SELECT id FROM media_assets WHERE id = ? AND status = 'active'")
    .get(mediaId) as { id: string } | undefined
  if (!row) throw new ServiceError('NOT_FOUND', '没有找到对应的媒体文件。')
}

export function assertPatchNotEmpty(patch: Record<string, unknown>): void {
  if (Object.keys(patch).length === 0) {
    throw validationError([{ path: 'patch', message: '至少需要修改一个字段' }])
  }
}

export function assertReorderIdsValid(orderedIds: readonly string[]): void {
  if (new Set(orderedIds).size !== orderedIds.length) {
    throw validationError([{ path: 'orderedIds', message: '排序列表不能包含重复项' }])
  }
}

export function validateMoneyFields(
  priceMinor: number | null | undefined,
  currencyCode: string | null | undefined
): void {
  if (priceMinor !== undefined && priceMinor !== null) {
    if (!Number.isInteger(priceMinor) || priceMinor < 0) {
      throw validationError([{ path: 'priceMinor', message: '价格必须是非负整数。' }])
    }
  }
  if (currencyCode !== undefined && currencyCode !== null && !/^[A-Za-z]{3}$/.test(currencyCode)) {
    throw validationError([{ path: 'currencyCode', message: '币种必须是 3 位字母代码。' }])
  }
}
