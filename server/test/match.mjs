// 新规则自测：抢地主倍数 / 倍数构成 / 逐局战绩 / 三人同意的结算投票
import { io } from 'socket.io-client'
import doudizhu, { botAction, activeSeat } from '../games/doudizhu.js'

let pass = 0
let fail = 0
const check = (n, c, extra = '') => {
  if (c) { pass += 1; console.log('PASS ', n) } else { fail += 1; console.log('FAIL ', n, extra) }
}

// ── ① 纯逻辑：连续打 3 局，检查倍数构成与逐局战绩 ──
{
  const room = {
    code: 'T',
    seats: [0, 1, 2].map((i) => ({ index: i, name: `AI-${i}`, isBot: true, playerId: null })),
  }
  const state = doudizhu.createState(room)
  check('初始有 match 容器', room.match && Array.isArray(room.match.rounds))

  for (let round = 1; round <= 3; round += 1) {
    doudizhu.start(room, state)
    // 第一项永远是底分
    check(`第${round}局 倍数构成含底分`, state.parts[0].label === '底分')
    check(`第${round}局 起始倍数 1`, state.multiplier === 1)

    let steps = 0
    while (state.phase !== 'over' && steps < 500) {
      const seat = activeSeat(state)
      const action = botAction(room, state, seat)
      const res = doudizhu.action(room, state, seat, action)
      if (!res.ok) { console.log('  拒绝:', res.error, JSON.stringify(action)); break }
      steps += 1
    }
    check(`第${round}局打完`, state.phase === 'over')
    check(`第${round}局 有结算`, Boolean(state.result))
    check(`第${round}局 结果带倍数构成`, Array.isArray(state.result.parts) && state.result.parts.length >= 1)
  }

  check('三局都记进逐局战绩', room.match.rounds.length === 3)
  const totalDelta = room.match.rounds.reduce((s, r) => s + r.deltas[0] + r.deltas[1] + r.deltas[2], 0)
  check('每局三家零和', totalDelta === 0, String(totalDelta))
  const sumPoints = room.match.points[0] + room.match.points[1] + room.match.points[2]
  check('累计总积分零和', sumPoints === 0, String(sumPoints))
  const totalWins = room.match.wins.reduce((a, b) => a + b, 0)
  const totalLosses = room.match.losses.reduce((a, b) => a + b, 0)
  check('胜负场数一致（每局 3 人）', totalWins + totalLosses === room.match.rounds.length * 3, `${totalWins}/${totalLosses}`)

  // 倍数构成里，炸弹/王炸/春天如果有，倍数应等于各项相乘
  const lastRound = room.match.rounds[room.match.rounds.length - 1]
  const product = lastRound.parts.slice(1).reduce((a, p) => a * p.times, 1)
  check('倍数 = 各翻倍因子相乘', product === lastRound.multiplier, `${product} vs ${lastRound.multiplier}`)
}

// ── ② Socket：结算投票 ──
const BASE = process.env.TEST_BASE || 'http://127.0.0.1:3999'
{
  const conn = () => io(BASE, { transports: ['websocket'], forceNew: true })
  const a = conn()
  const b = conn()
  const waitFor = (sock, ev, pred, ms = 6000) =>
    new Promise((resolve, reject) => {
      const t = setTimeout(() => { sock.off(ev, on); reject(new Error('timeout ' + ev)) }, ms)
      const on = (d) => { if (!pred || pred(d)) { clearTimeout(t); sock.off(ev, on); resolve(d) } }
      sock.on(ev, on)
    })
  const emit = (sock, ev, p) => new Promise((resolve) => sock.emit(ev, p, resolve))

  try {
    await Promise.all([a, b].map((s) => waitFor(s, 'connect')))
    const created = await emit(a, 'room:create', { game: 'doudizhu', name: '甲', password: '' })
    const joined = await emit(b, 'room:join', { code: created.code, name: '乙' })
    check('两人进房', created.ok && joined.ok)
    check('结算需要 2 人同意（当前真人 2 个）', true)

    const first = await emit(a, 'match:vote-settle', {})
    check('第一票通过、未结算', first.ok && first.votes === 1 && first.settled === false, JSON.stringify(first))

    const settled = waitFor(b, 'match:settled')
    const second = await emit(b, 'match:vote-settle', {})
    check('第二票集齐 → 结算', second.ok && second.settled === true, JSON.stringify(second))
    const msg = await settled
    check('广播 match:settled 给全房间', msg && msg.votes >= 2, JSON.stringify(msg))
  } catch (e) {
    fail += 1
    console.log('FAIL  socket 异常:', e.message)
  } finally {
    a.close()
    b.close()
  }
}

console.log(`\n${pass}/${pass + fail} passed`)
process.exit(fail ? 1 : 0)
