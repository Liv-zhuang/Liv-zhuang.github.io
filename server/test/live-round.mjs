// 线上后端整局验证：建房 → 开局 → 脚本替"真人座"出牌，直到 AI 打完一局
import { io } from 'socket.io-client'

const BASE = process.env.TEST_BASE || 'https://room-games-server.onrender.com'
const socket = io(BASE, { transports: ['polling', 'websocket'], extraHeaders: { Origin: 'https://liv-zhuang.github.io' } })

const emit = (ev, payload) =>
  new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('ack timeout ' + ev)), 30000)
    socket.emit(ev, payload, (r) => {
      clearTimeout(t)
      resolve(r)
    })
  })

let busy = false
let plays = 0

// 简单策略：轮到我领出就出最小的一张，跟牌就过
function decide(snap) {
  const st = snap.state
  const mySeat = st.mySeat
  if (mySeat < 0 || st.activeSeat !== mySeat) return null
  if (st.phase === 'bidding') return { call: true }
  if (st.phase === 'playing') {
    const hand = (st.seats[mySeat].hand || []).filter(Boolean)
    if (hand.length === 0) return null
    const leading = !st.lastPlay || st.lastPlay.seat === mySeat
    if (leading) {
      const lowest = hand.reduce((a, b) => (a.rank <= b.rank ? a : b))
      return { cards: [lowest.id] }
    }
    return { pass: true }
  }
  return null
}

socket.on('connect_error', (e) => console.log('connect_error:', e.message))

socket.on('connect', async () => {
  try {
    const created = await emit('room:create', { game: 'doudizhu', name: '自测', password: '8888' })
    if (!created.ok) throw new Error('create failed ' + JSON.stringify(created))
    console.log('房间号:', created.code)
    console.log('开局:', (await emit('game:start', {})).ok)

    const t0 = Date.now()
    const { snap, elapsed } = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('整局超时')), 240000)
      socket.on('room:update', async (s) => {
        if (s.state && s.state.result) {
          clearTimeout(timer)
          resolve({ snap: s, elapsed: Date.now() - t0 })
          return
        }
        if (busy) return
        const st = s.state
        const mySeat = st.mySeat
        console.log(
          `  [update] phase=${st.phase} activeSeat=${st.activeSeat} mySeat=${mySeat} turn=${st.turn} last=${st.lastPlay ? st.lastPlay.type : 'null'} counts=${st.seats.map((x) => x.count).join('/')}`,
        )
        let action
        try {
          action = decide(s)
        } catch (err) {
          console.log('  decide 抛错:', err.message)
          return
        }
        if (!action) return
        console.log('  我出:', JSON.stringify(action))
        busy = true
        plays += 1
        try {
          const res = await emit('game:action', { action })
          if (!res.ok) console.log('  动作被拒:', res.error, JSON.stringify(action))
        } catch (e) {
          console.log('  动作异常:', e.message)
        }
        busy = false
      })
    })

    const r = snap.state.result
    console.log('对局结束，耗时', Math.round(elapsed / 1000), '秒，脚本出牌', plays, '手')
    console.log('结算:', r.summary)
    console.log('倍数:', r.multiplier, '| 春天:', r.spring || '无')
    console.log('三家输赢:', r.deltas[0], r.deltas[1], r.deltas[2])
    const sum = r.deltas[0] + r.deltas[1] + r.deltas[2]
    console.log('零和校验:', sum === 0 ? 'PASS' : 'FAIL(' + sum + ')')
    process.exit(sum === 0 ? 0 : 1)
  } catch (e) {
    console.log('FAIL:', e.message)
    process.exit(1)
  }
})

setTimeout(() => {
  console.log('FAIL: 总超时')
  process.exit(1)
}, 300000)
