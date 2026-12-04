// 公开留言板的接口层：走站点已有的 Cloudflare Worker（/comments 端点）。
// Worker 地址见 src/lib/workerApi.js。
// 部署前 GET /comments 会返回 404（未部署）或直接连接失败，页面显示「评论区待部署」，不会假装有数据。
import { isWorkerConfigured, workerUrl } from './workerApi'

export const isCommentsConfigured = isWorkerConfigured

function normalizeComment(raw) {
  if (!raw || typeof raw !== 'object') return null
  const body = typeof raw.body === 'string' ? raw.body : ''
  if (!body) return null
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : `local-${raw.ts || 0}`,
    nickname: typeof raw.nickname === 'string' ? raw.nickname : '',
    body,
    ts: Number(raw.ts) || 0,
    parentId: typeof raw.parentId === 'string' && raw.parentId ? raw.parentId : null,
  }
}

export async function fetchComments(page) {
  if (!isWorkerConfigured()) return { ok: false, code: 'not-configured' }
  try {
    const res = await fetch(workerUrl(`/comments?page=${encodeURIComponent(page)}`), {
      headers: { Accept: 'application/json' },
    })
    if (res.status === 404) return { ok: false, code: 'not-deployed' }
    if (!res.ok) return { ok: false, code: 'network' }
    const data = await res.json()
    const list = Array.isArray(data.comments) ? data.comments : []
    return {
      ok: true,
      comments: list.map(normalizeComment).filter(Boolean),
      // 服务端读存储失败时置 true：前端要显示"暂时读不到"，不能显示"还没有留言"
      degraded: Boolean(data.degraded),
    }
  } catch {
    return { ok: false, code: 'network' }
  }
}

export async function postComment({ page, nickname, body, parentId }) {
  if (!isWorkerConfigured()) return { ok: false, code: 'not-configured' }
  try {
    const res = await fetch(workerUrl('/comments'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        page,
        nickname: nickname.trim(),
        body: body.trim(),
        ...(parentId ? { parentId } : {}),
      }),
    })
    if (res.status === 404) return { ok: false, code: 'not-deployed' }
    if (!res.ok) return { ok: false, code: 'network' }
    const data = await res.json().catch(() => null)
    if (data && data.ok === false) return { ok: false, code: 'rejected' }
    return { ok: true, comment: normalizeComment(data && data.comment) }
  } catch {
    return { ok: false, code: 'network' }
  }
}

export function formatCommentDate(ts) {
  if (!ts) return ''
  const d = new Date(ts)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}
