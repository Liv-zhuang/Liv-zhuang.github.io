// 2048 联机排行榜接口：走同一个 Cloudflare Worker 的 /scores 端点。
import { isWorkerConfigured, workerUrl } from './workerApi'

export const SCORE_MAX = 1000000
export const NAME_MAX = 16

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

export async function fetchScores() {
  if (!isWorkerConfigured()) return { ok: false, code: 'not-configured' }
  try {
    const res = await fetch(workerUrl('/scores'), { headers: { Accept: 'application/json' } })
    if (res.status === 404) return { ok: false, code: 'not-deployed' }
    if (!res.ok) return { ok: false, code: 'network' }
    const data = await res.json()
    return { ok: true, scores: normalize(data.scores) }
  } catch {
    return { ok: false, code: 'network' }
  }
}

export async function postScore({ name, score }) {
  if (!isWorkerConfigured()) return { ok: false, code: 'not-configured' }
  const cleanName = String(name || '').trim().slice(0, NAME_MAX)
  const cleanScore = Math.max(0, Math.min(SCORE_MAX, Math.floor(Number(score) || 0)))
  if (!cleanName || cleanScore <= 0) return { ok: false, code: 'invalid' }
  try {
    const res = await fetch(workerUrl('/scores'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ name: cleanName, score: cleanScore }),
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
