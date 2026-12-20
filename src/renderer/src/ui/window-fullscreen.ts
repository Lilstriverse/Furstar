import type { FurstarApi } from '@shared/contracts'

type OptionalFullscreenApp = Partial<FurstarApi['app']>

/**
 * 请求主窗口全屏切换；旧环境没有 app.setFullscreen 或调用失败时静默忽略，
 * 应用内沉浸模式仍由 app-ui-store 独立维持。
 */
export function requestWindowFullscreen(fullscreen: boolean): void {
  if (typeof window === 'undefined') return
  const api = (window as Window & { furstar?: FurstarApi }).furstar
  const appApi = api?.app as OptionalFullscreenApp | undefined
  const setFullscreen = appApi?.setFullscreen
  if (typeof setFullscreen !== 'function') return

  try {
    void Promise.resolve(setFullscreen({ fullscreen })).catch(() => undefined)
  } catch {
    // 保持当前应用内沉浸状态，避免全屏调用失败影响界面。
  }
}
