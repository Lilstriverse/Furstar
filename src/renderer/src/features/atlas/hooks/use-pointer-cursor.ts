import { useEffect, useMemo } from 'react'

interface PointerCursorHandlers {
  onPointerOver: () => void
  onPointerOut: () => void
}

/** 悬停可点击的 3D 对象时显示手型光标，并在组件卸载时恢复。 */
export function usePointerCursor(): PointerCursorHandlers {
  useEffect(
    () => () => {
      if (typeof document !== 'undefined') {
        document.body.style.cursor = ''
      }
    },
    []
  )

  return useMemo(
    () => ({
      onPointerOver: () => {
        if (typeof document !== 'undefined') {
          document.body.style.cursor = 'pointer'
        }
      },
      onPointerOut: () => {
        if (typeof document !== 'undefined') {
          document.body.style.cursor = ''
        }
      }
    }),
    []
  )
}
