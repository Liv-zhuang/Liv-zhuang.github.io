// Cloudflare Worker (service worker): 网站访问统计采集 + 查询接口
// KV 绑定 env: KV (kv_namespace)，面板口令: ADMIN_TOKEN (plain_text)

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
}

const LOG_TTL = 60 * 60 * 24 * 90 // 90 天
const UV_TTL = 60 * 60 * 24 * 4 // 4 天

// ── 公开留言板 ──────────────────────────────────────────────
const COMMENT_TTL = 60 * 60 * 24 * 365 // 1 年
const COMMENT_LIST_LIMIT = 50
const COMMENT_MAX_NAME = 24
const COMMENT_MAX_BODY = 600
const COMMENT_RATE_TTL = 20 // 秒：同一 IP 20 秒只能发一条
const COMMENT_PAGES = { about: true, jobs: true, play: true }

// ── 2048 联机排行榜 ─────────────────────────────────────────
const SCORE_TTL = 60 * 60 * 24 * 365 // 1 年
const SCORE_LIST_LIMIT = 20
const SCORE_MAX_NAME = 16
const SCORE_MAX_VALUE = 1000000
const SCORE_RATE_TTL = 5 // 秒：同一 IP 5 秒只能提交一次

// ── 公开的访问量读数（给页脚用，只返回两个整数）─────────────
const VISITS_CACHE_KEY = 'cache:visits:v1'
const VISITS_CACHE_TTL = 60 // 秒：60 秒内复用上次算好的结果，避免每次访问都扫 KV
const VISITS_CACHE_BACKUP_TTL = 600

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  })
}

function cleanText(value, max) {
  return String(value == null ? '' : value)
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .trim()
    .slice(0, max)
}

function commentPage(value) {
  const page = String(value || '').trim()
  return COMMENT_PAGES[page] ? page : null
}

async function handleCommentsList(request, env) {
  let page = null
  try {
    page = commentPage(new URL(request.url).searchParams.get('page'))
  } catch (e) {
    page = null
  }
  if (!page) return json({ ok: false, error: 'bad-page' }, 400)

  const items = []
  let cursor
  try {
    do {
      const res = await env.KV.list({ prefix: `comment:${page}:`, limit: 1000, cursor })
      for (const key of res.keys) {
        const meta = key.metadata || {}
        if (!meta.body) continue
        items.push({ nickname: meta.nickname || '', body: meta.body, ts: meta.ts || 0 })
      }
      cursor = res.list_complete ? undefined : res.cursor
    } while (cursor)
  } catch (e) {
    /* KV 未绑定等情况：返回空列表 */
  }

  items.sort((a, b) => (b.ts || 0) - (a.ts || 0))
  return json({ ok: true, comments: items.slice(0, COMMENT_LIST_LIMIT) })
}

async function handleCommentsPost(request, env) {
  let body = {}
  try {
    body = await request.json()
  } catch (e) {
    body = {}
  }

  const page = commentPage(body.page)
  if (!page) return json({ ok: false, error: 'bad-page' }, 400)

  const nickname = cleanText(body.nickname, COMMENT_MAX_NAME)
  const text = cleanText(body.body, COMMENT_MAX_BODY)
  if (!nickname || !text) return json({ ok: false, error: 'empty' }, 400)

  const ip = request.headers.get('cf-connecting-ip') || ''
  if (ip) {
    try {
      const key = `cmt-rl:${sha(ip)}`
      if (await env.KV.get(key)) return json({ ok: false, error: 'rate-limited' }, 429)
      await env.KV.put(key, '1', { expirationTtl: COMMENT_RATE_TTL })
    } catch (e) {
      /* 限流失败不阻断正常留言 */
    }
  }

  const ts = Date.now()
  try {
    await env.KV.put(`comment:${page}:${ts}:${Math.random().toString(36).slice(2, 8)}`, '', {
      metadata: { nickname, body: text, ts },
      expirationTtl: COMMENT_TTL,
    })
  } catch (e) {
    return json({ ok: false, error: 'storage' }, 500)
  }

  return json({ ok: true, comment: { nickname, body: text, ts } })
}

async function handleScoresList(request, env) {
  const items = []
  let cursor
  try {
    do {
      const res = await env.KV.list({ prefix: 'score:', limit: 1000, cursor })
      for (const key of res.keys) {
        const meta = key.metadata || {}
        if (typeof meta.score !== 'number') continue
        items.push({ name: meta.name || '', score: meta.score, ts: meta.ts || 0 })
      }
      cursor = res.list_complete ? undefined : res.cursor
    } while (cursor)
  } catch (e) {
    /* KV 未绑定等情况：返回空榜 */
  }

  items.sort((a, b) => b.score - a.score || (a.ts || 0) - (b.ts || 0))
  return json({ ok: true, scores: items.slice(0, SCORE_LIST_LIMIT) })
}

async function handleScoresPost(request, env) {
  let body = {}
  try {
    body = await request.json()
  } catch (e) {
    body = {}
  }

  const name = cleanText(body.name, SCORE_MAX_NAME)
  const score = Math.floor(Number(body.score))
  if (!name) return json({ ok: false, error: 'empty-name' }, 400)
  if (!Number.isFinite(score) || score <= 0 || score > SCORE_MAX_VALUE) {
    return json({ ok: false, error: 'bad-score' }, 400)
  }

  const ip = request.headers.get('cf-connecting-ip') || ''
  if (ip) {
    try {
      const key = `score-rl:${sha(ip)}`
      if (await env.KV.get(key)) return json({ ok: false, error: 'rate-limited' }, 429)
      await env.KV.put(key, '1', { expirationTtl: SCORE_RATE_TTL })
    } catch (e) {
      /* 限流失败不阻断提交 */
    }
  }

  const ts = Date.now()
  try {
    await env.KV.put(`score:${ts}:${Math.random().toString(36).slice(2, 8)}`, '', {
      metadata: { name, score, ts },
      expirationTtl: SCORE_TTL,
    })
  } catch (e) {
    return json({ ok: false, error: 'storage' }, 500)
  }

  return json({ ok: true })
}

// 扫 log: 前缀算出 PV（日志条数）与 UV（去重后的访客 IP 哈希数）
async function computeVisits(env) {
  let pv = 0
  const ips = new Set()
  let cursor
  try {
    do {
      const res = await env.KV.list({ prefix: 'log:', limit: 1000, cursor })
      for (const key of res.keys) {
        pv += 1
        const meta = key.metadata || {}
        if (meta.ip) ips.add(sha(meta.ip))
      }
      cursor = res.list_complete ? undefined : res.cursor
    } while (cursor)
  } catch (e) {
    /* KV 未绑定等情况：返回 0 */
  }
  return { pv, uv: ips.size }
}

// 公开、只读、只暴露两个整数，不含任何 IP / UA / 来源信息
async function handleVisits(request, env) {
  try {
    const raw = await env.KV.get(VISITS_CACHE_KEY)
    if (raw) {
      const cached = JSON.parse(raw)
      if (cached && typeof cached.pv === 'number' && Date.now() - cached.at < VISITS_CACHE_TTL * 1000) {
        return json({ ok: true, pv: cached.pv, uv: cached.uv, cached: true })
      }
    }
  } catch (e) {
    /* 缓存读失败就重新算 */
  }

  const { pv, uv } = await computeVisits(env)
  try {
    await env.KV.put(VISITS_CACHE_KEY, JSON.stringify({ pv, uv, at: Date.now() }), {
      expirationTtl: VISITS_CACHE_BACKUP_TTL,
    })
  } catch (e) {
    /* 写缓存失败不影响返回 */
  }
  return json({ ok: true, pv, uv, cached: false })
}


function sha(input) {
  let h = 2166136261
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0).toString(16)
}

function channelOf(referrer) {
  const r = (referrer || '').toLowerCase()
  if (!r) return 'direct'
  if (r.includes('google')) return 'google'
  if (r.includes('bing')) return 'bing'
  if (r.includes('baidu')) return 'baidu'
  if (r.includes('linkedin')) return 'linkedin'
  if (r.includes('weixin')) return 'wechat'
  if (r.includes('wechat')) return 'wechat'
  if (r.includes('douyin') || r.includes('tiktok')) return 'douyin'
  if (r.includes('xiaohongshu')) return 'xiaohongshu'
  if (r.includes('zhihu')) return 'zhihu'
  if (r.includes('juejin')) return 'juejin'
  if (r.includes('github')) return 'github'
  return 'external'
}

async function handleHit(request, env) {
  const ip = request.headers.get('cf-connecting-ip') || ''
  const country = request.headers.get('cf-ipcountry') || ''
  const ua = (request.headers.get('user-agent') || '').slice(0, 200)
  const acceptLang = (request.headers.get('accept-language') || '').slice(0, 60)

  let body = {}
  try {
    const raw = await request.text()
    if (raw) body = JSON.parse(raw)
  } catch (e) {
    /* ignore */
  }
  const referrer = (body.referrer || '').slice(0, 500)

  const ts = Date.now()
  const day = new Date(ts).toISOString().slice(0, 10)

  const meta = { ip, country, ua, referrer, acceptLang, ts, page: (body.page || '').slice(0, 120) }

  try {
    await env.KV.put(`log:${day}:${ts}:${Math.random().toString(36).slice(2, 10)}`, '', {
      metadata: meta,
      expirationTtl: LOG_TTL,
    })
    if (ip) {
      await env.KV.put(`uv:${day}:${sha(ip)}`, '1', { expirationTtl: UV_TTL })
    }
  } catch (e) {
    /* KV 异常不影响页面 */
  }

  return new Response('ok', { headers: CORS })
}

async function handleStats(request, env) {
  const expected = env.ADMIN_TOKEN || ''
  let given = ''
  try {
    const u = new URL(request.url)
    given = u.searchParams.get('token') || request.headers.get('x-token') || ''
  } catch (e) {
    /* ignore */
  }
  if (!expected || given !== expected) {
    return new Response('unauthorized', { status: 401, headers: CORS })
  }

  const logs = []
  let cursor = undefined
  try {
    do {
      const page = await env.KV.list({ prefix: 'log:', limit: 1000, cursor })
      logs.push(...page.keys.map((k) => k.metadata))
      cursor = page.list_complete ? undefined : page.cursor
    } while (cursor)
  } catch (e) {
    /* KV 未绑定等情况，返回空数据 */
  }

  const today = new Date().toISOString().slice(0, 10)
  const pv = logs.length
  let pvToday = 0
  let uvToday = 0
  const byChannel = {}
  const byCountry = {}
  const byDay = {}
  const todayIps = new Set()

  for (const l of logs) {
    if (!l || !l.ts) continue
    const d = new Date(l.ts).toISOString().slice(0, 10)
    byDay[d] = (byDay[d] || 0) + 1
    if (d === today) {
      pvToday += 1
      if (l.ip) todayIps.add(l.ip)
    }
    byChannel[channelOf(l.referrer)] = (byChannel[channelOf(l.referrer)] || 0) + 1
    const c = l.country || 'Unknown'
    byCountry[c] = (byCountry[c] || 0) + 1
  }
  uvToday = todayIps.size

  const recent = logs
    .slice()
    .sort((a, b) => (b.ts || 0) - (a.ts || 0))
    .slice(0, 50)
    .map((l) => ({ ts: l.ts, ip: l.ip, country: l.country, ua: l.ua, referrer: l.referrer, page: l.page }))

  return new Response(JSON.stringify({ pv, pvToday, uvToday, byDay, byChannel, byCountry, recent }), {
    headers: { ...CORS, 'Content-Type': 'application/json' },
  })
}

async function handleRequest(request) {
  const env = { KV: KV, ADMIN_TOKEN: ADMIN_TOKEN }
  const url = new URL(request.url)
  if (request.method === 'OPTIONS') return new Response(null, { headers: CORS })

  if (url.pathname === '/hit' && request.method === 'POST') {
    return handleHit(request, env)
  }
  if (url.pathname === '/api/stats' && request.method === 'GET') {
    return handleStats(request, env)
  }
  if (url.pathname === '/comments' && request.method === 'GET') {
    return handleCommentsList(request, env)
  }
  if (url.pathname === '/comments' && request.method === 'POST') {
    return handleCommentsPost(request, env)
  }
  if (url.pathname === '/scores' && request.method === 'GET') {
    return handleScoresList(request, env)
  }
  if (url.pathname === '/scores' && request.method === 'POST') {
    return handleScoresPost(request, env)
  }
  if (url.pathname === '/api/visits' && request.method === 'GET') {
    return handleVisits(request, env)
  }
  return new Response('not found', { status: 404, headers: CORS })
}

addEventListener('fetch', (event) => {
  event.respondWith(handleRequest(event.request))
})
