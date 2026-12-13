import { useEffect, useState } from 'react'
import type { AppInfo } from '@shared/contracts/app'

/** 只读取 app.info；不访问其它 IPC 通道。 */
export function useAppInfo(): AppInfo | null {
  const [info, setInfo] = useState<AppInfo | null>(null)

  useEffect(() => {
    let active = true
    const api = window.furstar?.app

    if (!api)
      return () => {
        active = false
      }

    api
      .info()
      .then((result) => {
        if (active) setInfo(result.ok ? result.data : null)
      })
      .catch(() => {
        if (active) setInfo(null)
      })

    return () => {
      active = false
    }
  }, [])

  return info
}
