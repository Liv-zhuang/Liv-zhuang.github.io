// 联机排行榜接口：走同一个 Cloudflare Worker 的 /scores 端点。
// 按"榜"区分：2048 比分数（越大越好），扫雷 / 数独 比用时（越短越好）。
import { isWorkerConfigured, workerUrl } from './workerApi'

export const SCORE_MAX = 1000000
export const TIME_MAX = 86400
export const NAME_MAX = 16

// metric: 'score' = 越大越好，'time' = 越短越好
export const BOARDS = {
  '2048': { metric: 'score', max: SCORE_MAX },
  mines: { metric: 'time', max: TIME_MAX },
  sudoku: { metric: 'time', max: TIME_MAX },
  runner: { metric: 'score', max: SCORE_MAX },
  metro: { metric: 'score', max: SCORE_MAX },
}

export function isLeaderboardConfigured() {
  return isWorkerConfigured()
}

function normalize(list) {
  if (!Array.isArray(list)) return []
  return list
    .filter((item) => item && typeof item.score === 'number')
    .map((item) => ({
      name: String(item.name || ''),
      score: Number(item.score) || 0,
      ts: Number(item.ts) || 0,
    }))
}

export async function fetchScores(board = '2048') {
  if (!isWorkerConfigured()) return { ok: false, code: 'not-configured' }
  const query = board && board !== '2048' ? `?board=${encodeURIComponent(board)}` : ''
  try {
    const res = await fetch(workerUrl('/scores' + query), { headers: { Accept: 'application/json' } })
    if (res.status === 404) return { ok: false, code: 'not-deployed' }
    if (!res.ok) return { ok: false, code: 'network' }
    const data = await res.json()
    return { ok: true, scores: normalize(data.scores), degraded: Boolean(data.degraded) }
  } catch {
    return { ok: false, code: 'network' }
  }
}

export async function postScore({ name, score, board = '2048' }) {
  if (!isWorkerConfigured()) return { ok: false, code: 'not-configured' }
  const rule = BOARDS[board] || BOARDS['2048']
  const cleanName = String(name || '').trim().slice(0, NAME_MAX)
  const cleanScore = Math.max(0, Math.min(rule.max, Math.floor(Number(score) || 0)))
  if (!cleanName || cleanScore <= 0) return { ok: false, code: 'invalid' }
  try {
    const res = await fetch(workerUrl('/scores'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ name: cleanName, score: cleanScore, board }),
    })
    if (res.status === 404) return { ok: false, code: 'not-deployed' }
    if (!res.ok) return { ok: false, code: 'network' }
    const data = await res.json().catch(() => null)
    if (data && data.ok === false) return { ok: false, code: 'rejected' }
    return { ok: true }
  } catch {
    return { ok: false, code: 'network' }
  }
}

export function formatScore(score, board = '2048') {
  const metric = (BOARDS[board] || BOARDS['2048']).metric
  return metric === 'time' ? `${score}s` : String(score)
}
