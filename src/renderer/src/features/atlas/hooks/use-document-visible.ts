import { useEffect, useState } from 'react'

/**
 * 页面不可见时暂停 3D 渲染循环（架构第 16 章）。
 * 只观察 document 可见性，不触发任何网络或存储访问。
 */
export function useDocumentVisible(): boolean {
  const [visible, setVisible] = useState(() => {
    if (typeof document === 'undefined') return true
    return document.visibilityState !== 'hidden'
  })

  useEffect(() => {
    const handleChange = (): void => setVisible(document.visibilityState !== 'hidden')
    document.addEventListener('visibilitychange', handleChange)
    return () => document.removeEventListener('visibilitychange', handleChange)
  }, [])

  return visible
}
