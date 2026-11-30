// 公开留言板的接口层：走站点已有的 Cloudflare Worker（/comments 端点）。
// Worker 地址见 src/lib/workerApi.js。
// 部署前 GET /comments 会返回 404（未部署）或直接连接失败，页面显示「评论区待部署」，不会假装有数据。
import { isWorkerConfigured, workerUrl } from './workerApi'

export const isCommentsConfigured = isWorkerConfigured

export async function fetchComments(page) {
  if (!isWorkerConfigured()) return { ok: false, code: 'not-configured' }
  try {
    const res = await fetch(workerUrl(`/comments?page=${encodeURIComponent(page)}`), {
      headers: { Accept: 'application/json' },
    })
    if (res.status === 404) return { ok: false, code: 'not-deployed' }
    if (!res.ok) return { ok: false, code: 'network' }
    const data = await res.json()
    return { ok: true, comments: Array.isArray(data.comments) ? data.comments : [] }
  } catch {
    return { ok: false, code: 'network' }
  }
}

export async function postComment({ page, nickname, body }) {
  if (!isWorkerConfigured()) return { ok: false, code: 'not-configured' }
  try {
    const res = await fetch(workerUrl('/comments'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ page, nickname: nickname.trim(), body: body.trim() }),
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

export function formatCommentDate(ts) {
  if (!ts) return ''
  const d = new Date(ts)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}
