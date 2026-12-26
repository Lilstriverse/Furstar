export interface NetworkPolicy {
  packaged: boolean
  devServerUrl?: string | null
}

const LOCAL_ALLOWED_PROTOCOLS = new Set([
  'file:',
  'devtools:',
  'blob:',
  'data:',
  'about:',
  'chrome-extension:',
  'furstar-media:',
  'furstar-audio:'
])

function parseUrl(rawUrl: string): URL | null {
  try {
    return new URL(rawUrl)
  } catch {
    return null
  }
}

function matchesDevOrigin(url: URL, devServerUrl: string): boolean {
  const dev = parseUrl(devServerUrl)
  if (!dev) return false
  return url.origin === dev.origin
}

function isLocalDevSocket(url: URL, devServerUrl: string): boolean {
  const dev = parseUrl(devServerUrl)
  if (!dev) return false
  const localHosts = new Set(['localhost', '127.0.0.1', '[::1]', '::1'])
  return localHosts.has(url.hostname) || url.hostname === dev.hostname
}

/**
 * 离线请求策略：自定义协议与本地资源放行；正式包阻断全部 http(s)；
 * 开发模式只放行 Vite 源本身与本地 HMR socket。
 */
export function isRequestAllowed(rawUrl: string, policy: NetworkPolicy): boolean {
  const url = parseUrl(rawUrl)
  if (!url) return false
  if (LOCAL_ALLOWED_PROTOCOLS.has(url.protocol)) return true

  if (url.protocol === 'http:' || url.protocol === 'https:') {
    if (policy.packaged) return false
    if (!policy.devServerUrl) return false
    return matchesDevOrigin(url, policy.devServerUrl)
  }

  if (url.protocol === 'ws:' || url.protocol === 'wss:') {
    if (policy.packaged) return false
    if (!policy.devServerUrl) return false
    return isLocalDevSocket(url, policy.devServerUrl)
  }

  return false
}

const BASE_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: furstar-media:",
  "media-src 'self' furstar-media: furstar-audio:",
  "font-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'"
]

/** 正式包使用严格 CSP；开发模式额外保留 Vite HMR 与 React preamble。 */
export function contentSecurityPolicy(packaged: boolean): string {
  const connect = packaged
    ? "connect-src 'self'"
    : "connect-src 'self' ws://localhost:* http://localhost:* ws://127.0.0.1:* http://127.0.0.1:*"

  // Vite 的 React 插件会注入内联 preamble；只允许开发模式使用 unsafe-inline。
  // 正式包仍严格使用 script-src 'self'。
  const scriptSrc = packaged ? "script-src 'self'" : "script-src 'self' 'unsafe-inline'"
  const directives = BASE_CSP.map((directive) =>
    directive.startsWith('script-src') ? scriptSrc : directive
  )

  return [...directives, connect].join('; ')
}
