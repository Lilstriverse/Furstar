const DEFAULT_STORY_CONTENT_JSON = '{"type":"doc","content":[]}'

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

/** 渲染层预校验，规则与主进程受限富文本校验保持一致；主进程校验仍为最终准绳。 */
export function validateStoryContentJson(contentJson: string): string | null {
  let parsed: unknown
  try {
    parsed = JSON.parse(contentJson)
  } catch {
    return '故事内容必须是合法的受限 JSON。'
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return '故事内容必须是 JSON 对象。'
  }
  return findForbiddenContent(parsed)
}

export function normalizeStoryContentJson(contentJson: string): string {
  const trimmed = contentJson.trim()
  return trimmed.length > 0 ? trimmed : DEFAULT_STORY_CONTENT_JSON
}
