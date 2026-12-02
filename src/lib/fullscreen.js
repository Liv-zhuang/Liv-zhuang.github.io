import { useCallback, useEffect, useState } from 'react'

// 全屏：作用在给定的 ref 元素上（整个游戏窗口），而不是整页
export function useFullscreen(ref) {
  const [isFull, setIsFull] = useState(false)

  useEffect(() => {
    const onChange = () => setIsFull(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  const toggle = useCallback(() => {
    const el = ref && ref.current
    if (!el) return
    try {
      if (document.fullscreenElement) {
        document.exitFullscreen()
      } else if (el.requestFullscreen) {
        el.requestFullscreen()
      } else if (el.webkitRequestFullscreen) {
        el.webkitRequestFullscreen()
      }
    } catch {
      /* 不支持就算了，不影响游戏 */
    }
  }, [ref])

  return { isFull, toggle }
}
