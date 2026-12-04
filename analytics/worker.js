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
const COMMENT_PAGES = { about: true, jobs: true, play: true, games: true, mines: true, sudoku: true, metro: true }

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

// 多行文本（留言正文）：保留换行，只清洗其它控制字符，并把连续空行压到最多一段
function cleanMultiline(value, max) {
  return String(value == null ? '' : value)
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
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
  let degraded = false
  try {
    do {
      const res = await env.KV.list({ prefix: `comment:${page}:`, limit: 1000, cursor })
      for (const key of res.keys) {
        const meta = key.metadata || {}
        if (!meta.body) continue
        items.push({
          id: key.name,
          nickname: meta.nickname || '',
          body: meta.body,
          ts: meta.ts || 0,
          parentId: meta.parentId || null,
        })
      }
      cursor = res.list_complete ? undefined : res.cursor
    } while (cursor)
  } catch (e) {
    // 读失败不能伪装成"没有评论"——留言会看起来像凭空消失
    degraded = true
  }

  items.sort((a, b) => (b.ts || 0) - (a.ts || 0))
  return json(degraded ? { ok: true, comments: items, degraded: true } : { ok: true, comments: items })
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
  const text = cleanMultiline(body.body, COMMENT_MAX_BODY)
  if (!nickname || !text) return json({ ok: false, error: 'empty' }, 400)

  // 回复：校验父评论存在且属于同一页
  let parentId = null
  const rawParent = cleanText(body.parentId, 200)
  if (rawParent) {
    let ok = false
    try {
      let cursor
      do {
        const res = await env.KV.list({ prefix: `comment:${page}:`, limit: 1000, cursor })
        if (res.keys.some((k) => k.name === rawParent)) {
          ok = true
          break
        }
        cursor = res.list_complete ? undefined : res.cursor
      } while (cursor)
    } catch (e) {
      ok = false
    }
    if (!ok) return json({ ok: false, error: 'bad-parent' }, 400)
    parentId = rawParent
  }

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
  const id = `comment:${page}:${ts}:${Math.random().toString(36).slice(2, 8)}`
  try {
    await env.KV.put(id, '', {
      metadata: { nickname, body: text, ts, parentId },
      expirationTtl: COMMENT_TTL,
    })
  } catch (e) {
    return json({ ok: false, error: 'storage' }, 500)
  }

  return json({ ok: true, comment: { id, nickname, body: text, ts, parentId } })
}

// 需要 ADMIN_TOKEN 的内容管理：留言改名/改正文/删除，排行榜成绩删除（给站主用）
async function handleCommentAdmin(request, env) {
  let body = {}
  try {
    body = await request.json()
  } catch (e) {
    body = {}
  }

  const expected = env.ADMIN_TOKEN || ''
  const given = String(body.token || '')
  if (!expected || given !== expected) return json({ ok: false, error: 'unauthorized' }, 401)

  const action = String(body.action || '')
  const id = String(body.id || '')
  const isComment = id.startsWith('comment:')
  const isScore = id.startsWith('score:')
  if (!isComment && !isScore) return json({ ok: false, error: 'bad-id' }, 400)
  if (isScore && action !== 'delete') return json({ ok: false, error: 'bad-action' }, 400)

  let current = null
  try {
    current = await env.KV.getWithMetadata(id)
  } catch (e) {
    current = null
  }
  const meta = current && current.metadata
  if (!meta) return json({ ok: false, error: 'not-found' }, 404)

  if (action === 'rename') {
    const nickname = cleanText(body.nickname, COMMENT_MAX_NAME)
    if (!nickname) return json({ ok: false, error: 'empty-name' }, 400)
    try {
      await env.KV.put(id, current.value || '', {
        metadata: { ...meta, nickname },
        expirationTtl: COMMENT_TTL,
      })
    } catch (e) {
      return json({ ok: false, error: 'storage' }, 500)
    }
    return json({ ok: true, id, nickname })
  }

  if (action === 'edit') {
    const bodyText = cleanMultiline(body.body, COMMENT_MAX_BODY)
    if (!bodyText) return json({ ok: false, error: 'empty-body' }, 400)
    try {
      await env.KV.put(id, current.value || '', {
        metadata: { ...meta, body: bodyText },
        expirationTtl: COMMENT_TTL,
      })
    } catch (e) {
      return json({ ok: false, error: 'storage' }, 500)
    }
    return json({ ok: true, id })
  }

  if (action === 'delete') {
    try {
      await env.KV.delete(id)
    } catch (e) {
      return json({ ok: false, error: 'storage' }, 500)
    }
    return json({ ok: true, id, deleted: true })
  }

  return json({ ok: false, error: 'bad-action' }, 400)
}

// 排行榜按"榜"区分：2048 比分数（越大越好），扫雷/数独比用时（越短越好）
const SCORE_BOARDS = {
  '2048': { order: 'desc', min: 1, max: 1000000 },
  mines: { order: 'asc', min: 1, max: 86400 },
  sudoku: { order: 'asc', min: 1, max: 86400 },
  runner: { order: 'desc', min: 1, max: 1000000 },
  metro: { order: 'desc', min: 1, max: 1000000 },
}
const DEFAULT_BOARD = '2048'

function boardOf(value) {
  return typeof value === 'string' && SCORE_BOARDS[value] ? value : null
}

// 榜单短缓存：同一 isolate 内 30 秒复用，避免每次翻页/刷新都触发一次 KV.list
const SCORE_CACHE = new Map()
const SCORE_CACHE_TTL = 30 * 1000

async function handleScoresList(request, env) {
  const cachedEntry = SCORE_CACHE.get(request.url)
  if (cachedEntry && Date.now() - cachedEntry.at < SCORE_CACHE_TTL) {
    return json(cachedEntry.body)
  }
  let board = DEFAULT_BOARD
  try {
    const asked = boardOf(new URL(request.url).searchParams.get('board'))
    if (asked) board = asked
  } catch (e) {
    /* 用默认榜 */
  }

  const items = []
  let cursor
  let degraded = false
  try {
    do {
      const res = await env.KV.list({ prefix: 'score:', limit: 1000, cursor })
      for (const key of res.keys) {
        const meta = key.metadata || {}
        if (typeof meta.score !== 'number') continue
        // 老数据没有 board 字段，一律算 2048 的榜
        const entryBoard = SCORE_BOARDS[meta.board] ? meta.board : DEFAULT_BOARD
        if (entryBoard !== board) continue
        items.push({
          id: key.name,
          name: meta.name || '',
          score: meta.score,
          ts: meta.ts || 0,
          // 部分榜（如跑酷）会附带额外数据，没有就不返回
          ...(typeof meta.coins === 'number' ? { coins: meta.coins } : {}),
          ...(typeof meta.maxSpeed === 'number' ? { maxSpeed: meta.maxSpeed } : {}),
          ...(typeof meta.distance === 'number' ? { distance: meta.distance } : {}),
        })
      }
      cursor = res.list_complete ? undefined : res.cursor
    } while (cursor)
  } catch (e) {
    // 读失败不要伪装成"榜单是空的"：标记 degraded，前端据此提示"暂时读不到"
    degraded = true
  }

  const asc = SCORE_BOARDS[board].order === 'asc'
  items.sort((a, b) => (asc ? a.score - b.score : b.score - a.score) || (a.ts || 0) - (b.ts || 0))
  const out = { ok: true, board, scores: items.slice(0, SCORE_LIST_LIMIT) }
  if (degraded) {
    out.degraded = true
  } else {
    SCORE_CACHE.set(request.url, { at: Date.now(), body: out })
  }
  return json(out)
}

async function handleScoresPost(request, env) {
  let body = {}
  try {
    body = await request.json()
  } catch (e) {
    body = {}
  }

  const board = boardOf(body.board) || DEFAULT_BOARD
  const rule = SCORE_BOARDS[board]
  const name = cleanText(body.name, SCORE_MAX_NAME)
  const score = Math.floor(Number(body.score))
  if (!name) return json({ ok: false, error: 'empty-name' }, 400)
  if (!Number.isFinite(score) || score < rule.min || score > rule.max) {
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
  // 可选附加数据：跑酷榜会带上金币 / 极速 / 距离，方便榜单里展示细节
  const extra = {}
  for (const [key, max] of [['coins', 100000], ['maxSpeed', 1000], ['distance', 1000000]]) {
    const v = Math.floor(Number(body[key]))
    if (Number.isFinite(v) && v >= 0 && v <= max) extra[key] = v
  }
  try {
    await env.KV.put(`score:${ts}:${Math.random().toString(36).slice(2, 8)}`, '', {
      metadata: { name, score, ts, board, ...extra },
      expirationTtl: SCORE_TTL,
    })
  } catch (e) {
    return json({ ok: false, error: 'storage' }, 500)
  }

  return json({ ok: true, board })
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
  if (url.pathname === '/api/admin/comment' && request.method === 'POST') {
    return handleCommentAdmin(request, env)
  }
  return new Response('not found', { status: 404, headers: CORS })
}

addEventListener('fetch', (event) => {
  event.respondWith(handleRequest(event.request))
})
