import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'

// 「页面全屏」：不是浏览器/系统的全屏 API，而是把游戏窗口放大到铺满整个页面视口。
// 好处：
//   1. 不会把地址栏和标签栏藏掉，按 Esc 就退回页面
//   2. 状态存在 localStorage，切到别的游戏页面依然保持放大 —— 像站点里的一个小程序
const KEY = 'livgame.maximized'

const ViewportContext = createContext(null)

function readStored() {
  try {
    return window.localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

function writeStored(value) {
  try {
    window.localStorage.setItem(KEY, value ? '1' : '0')
  } catch {
    /* 忽略 */
  }
}

export function GameViewportProvider({ children }) {
  const [maximized, setMaximized] = useState(readStored)

  const toggle = useCallback(() => {
    setMaximized((prev) => {
      const next = !prev
      writeStored(next)
      return next
    })
  }, [])

  const exit = useCallback(() => {
    setMaximized(false)
    writeStored(false)
  }, [])

  // 放大状态下按 Esc 退出
  useEffect(() => {
    if (!maximized) return undefined
    const onKey = (event) => {
      if (event.key === 'Escape') exit()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [maximized, exit])

  const value = useMemo(() => ({ maximized, toggle, exit }), [maximized, toggle, exit])
  return <ViewportContext.Provider value={value}>{children}</ViewportContext.Provider>
}

export function useGameViewport() {
  return useContext(ViewportContext) || { maximized: false, toggle: () => {}, exit: () => {} }
}

// 窗口上三个按钮的语义（像桌面窗口）：
//   红 = 关闭：放大状态下先还原窗口并留在本页；普通状态下真正关掉（回上一级）
//   黄 = 最小化到后台：直接回上一级，但**保留窗口形态**（下次进来还是原来的大小/全屏）
//        例外：游戏广场没有"更上一级的游戏"，所以它的黄点是「缩回大厅窗口」（minimizeShrinks）
//   绿 = 页面全屏 ⇄ 还原
export function useWindowActions(parentHref, { minimizeShrinks = false } = {}) {
  const { maximized, exit } = useGameViewport()

  const go = useCallback((href) => {
    try {
      window.location.hash = href
    } catch {
      /* 忽略 */
    }
  }, [])

  const close = useCallback(() => {
    if (maximized) exit()
    else go(parentHref)
  }, [maximized, exit, go, parentHref])

  const minimize = useCallback(() => {
    // 广场上：放大时只是缩回"游戏大厅"窗口，不跳页
    if (minimizeShrinks && maximized) {
      exit()
      return
    }
    go(parentHref)
  }, [minimizeShrinks, maximized, exit, go, parentHref])

  return { maximized, close, minimize }
}

// 放大时锁住页面滚动；组件卸载（离开游戏页）时自动恢复
export function useBodyScrollLock(active) {
  useEffect(() => {
    if (!active) return undefined
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [active])
}

// 放大时的定位样式（铺满页面视口，盖住站点导航）
export const MAXIMIZED_SX = {
  position: 'fixed',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  width: '100vw',
  height: '100vh',
  maxWidth: 'none',
  margin: 0,
  zIndex: 1150,
  borderRadius: 0,
  border: 'none',
  overflowY: 'auto',
  overflowX: 'hidden',
}
