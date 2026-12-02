// 查：① 一局打完后能否 game:restart ② 抢地主流程是否符合预期
import { io } from 'socket.io-client'

const BASE = process.env.TEST_BASE || 'http://127.0.0.1:3999'
const s = io(BASE, { transports: ['websocket'], forceNew: true })
const emit = (ev, p) => new Promise((r) => s.emit(ev, p, r))
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

let snap = null
s.on('room:update', (d) => { snap = d })

await new Promise((r) => s.on('connect', r))
const c = await emit('room:create', { game: 'doudizhu', name: '重启测试', password: '' })
console.log('房间:', c.code, 'role=' + c.role)

// 加两个 AI
await emit('room:add-bot', {})
await emit('room:add-bot', {})
await wait(300)

console.log('开局:', (await emit('game:start', {})).ok)

// 房主当"真人"，其余是 AI：轮到我时用最保守的策略出牌
let steps = 0
while (steps < 400) {
  await wait(150)
  if (!snap || !snap.state) continue
  const st = snap.state
  if (st.phase === 'over') break
  if (st.activeSeat !== st.mySeat) continue
  steps += 1

  let action = null
  if (st.phase === 'bidding') action = { call: true }
  else if (st.phase === 'robbing') action = { rob: false }
  else if (st.phase === 'playing') {
    const hand = st.seats[st.mySeat].hand.filter(Boolean)
    if (!hand.length) continue
    const leading = !st.lastPlay || st.lastPlay.seat === st.mySeat
    action = leading ? { cards: [hand[0].id] } : { pass: true }
  }
  if (!action) continue
  const r = await emit('game:action', { action })
  if (!r.ok) console.log('  动作被拒:', r.error, JSON.stringify(action))
}
await wait(600)
console.log('对局结束?', snap.state.phase, '| 结算:', snap.state.result ? snap.state.result.summary : '无')

// 关键：开下一局
const re = await emit('game:restart', {})
console.log('game:restart →', JSON.stringify(re))
await wait(900)
console.log('重启后 phase:', snap.state ? snap.state.phase : 'null', '| 手牌数:', snap.state ? snap.state.seats[snap.state.mySeat].count : '-')
console.log('上一局战绩还在?', snap.state && snap.state.match ? snap.state.match.rounds.length + ' 局' : '丢失')

process.exit(0)
