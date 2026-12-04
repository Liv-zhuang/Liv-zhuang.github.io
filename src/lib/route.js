import { useEffect, useState } from 'react'

// 三个视图的 hash 路由。刻意不引入 react-router-dom：
// GitHub Pages 是纯静态托管，hash 天然不会 404，且 sitemap 不受影响。
export const HASH_HOME = '#/'
export const HASH_ABOUT = '#/about'
export const HASH_JOBS = '#/jobs'
export const HASH_GAMES = '#/games'
export const HASH_MINES = '#/mines'
export const HASH_SUDOKU = '#/sudoku'
export const HASH_PLAY = '#/play'
export const HASH_RUNNER = '#/runner'

// 「关于我」页内的锚点，不能当作页面切换处理，否则会把用户踢回首页。
const ANCHOR_IDS = ['#focus', '#track', '#contact', '#top', '#network']

function normalize(hash) {
  return (hash || '').trim()
}

function pathOf(hash) {
  const raw = normalize(hash)
  return raw.startsWith('#') ? raw.slice(1) : raw
}

// 返回 'home' | 'about' | 'jobs' | 'games' | 'play'，锚点等非页面 hash 返回 null（表示保持当前视图）。
export function parseRoute(hash) {
  const path = pathOf(hash)
  if (path === '' || path === '/') return 'home'
  if (path === '/about') return 'about'
  if (path === '/jobs') return 'jobs'
  if (path === '/games') return 'games'
  if (path === '/mines') return 'mines'
  if (path === '/sudoku') return 'sudoku'
  if (path === '/play') return 'play'
  if (path === '/runner') return 'runner'
  return null
}

export function isAnchorHash(hash) {
  return ANCHOR_IDS.includes(normalize(hash))
}

export function initialRoute() {
  const parsed = parseRoute(window.location.hash)
  if (parsed) return parsed
  // 直接以 /#focus 这类锚点打开时，落到它所属的「关于我」页
  return isAnchorHash(window.location.hash) ? 'about' : 'home'
}

export function useRoute() {
  const [route, setRoute] = useState(initialRoute)

  useEffect(() => {
    const onHashChange = () => {
      const next = parseRoute(window.location.hash)
      if (!next) return // 页内锚点：交给浏览器，不切换视图
      setRoute(next)
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
    }
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  return route
}
