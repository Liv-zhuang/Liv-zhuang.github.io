// 联调驱动：建房 → 等浏览器加入 → 开局 → 房主叫地主 → 挂着看浏览器抢地主
import { io } from 'socket.io-client'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

const BASE = process.env.TEST_BASE || 'http://127.0.0.1:3999'
const socket = io(BASE, { transports: ['websocket'] })
const emit = (ev, p) => new Promise((r) => socket.emit(ev, p, r))
let acted = false

socket.on('connect', async () => {
  const created = await emit('room:create', { game: 'doudizhu', name: '房主', password: '' })
  writeFileSync(join(tmpdir(), 'rg-code.txt'), created.code, 'utf8')
  console.log('CODE=' + created.code)

  // 等浏览器进来（6 秒）
  await new Promise((r) => setTimeout(r, 11000))
  console.log('开局:', (await emit('game:start', {})).ok)

  socket.on('room:update', async (s) => {
    const st = s.state
    if (!st) return
    if (st.phase === 'bidding' && st.activeSeat === 0 && !acted) {
      acted = true
      const r = await emit('game:action', { action: { call: true } })
      console.log('房主叫地主:', r.ok ? 'ok' : r.error, '→ 阶段', st.phase)
    }
    if (st.phase === 'robbing') {
      console.log(`  [抢地主] 轮到座位 ${st.robSeat} · 倍数 x${st.multiplier} · 明细 ${st.parts.map(p=>p.label+'×'+p.times).join('/')}`)
    }
  })
})

setTimeout(() => process.exit(0), 90000)
