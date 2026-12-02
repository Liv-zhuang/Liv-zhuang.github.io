// 抢地主规则验证：叫 → 抢 → 反抢 → 上限
import doudizhu from '../games/doudizhu.js'

let pass = 0, fail = 0
const check = (n, ok, extra='') => { ok ? pass++ : fail++; console.log((ok?'PASS ':'FAIL ')+n, ok?'':extra) }

function fresh() {
  const room = { code:'T', difficulty:'easy', seats:[0,1,2].map(i=>({index:i,name:'P'+i,isBot:false,playerId:'p'+i})) }
  const state = doudizhu.createState(room)
  doudizhu.start(room, state)
  return { room, state }
}
const act = (room, state, seat, a) => doudizhu.action(room, state, seat, a)
const phase = (s) => s.phase

// 场景 A：0 叫，1 抢，2 不抢 → 1 当地主，x2
{
  const { room, state } = fresh()
  act(room, state, 0, { call: true })
  check('A 叫地主后进入抢地主', phase(state) === 'robbing')
  check('A 第一个该抢的是 1', doudizhu.activeSeat(state) === 1)
  act(room, state, 1, { rob: true })
  check('A 抢后倍数 x2', state.multiplier === 2, String(state.multiplier))
  // 1 抢了 0 → 0 获得反抢机会，队列变成 [2, 0]
  check('A 队列追加了被抢的 0', state.robQueue[state.robQueue.length-1] === 0, JSON.stringify(state.robQueue))
  act(room, state, 2, { rob: false })
  check('A 轮到 0 反抢', doudizhu.activeSeat(state) === 0)
  act(room, state, 0, { rob: false })
  check('A 地主是 1', state.landlord === 1, String(state.landlord))
  check('A 倍数仍是 2', state.multiplier === 2, String(state.multiplier))
  check('A 地主拿 20 张', state.hands[1].length === 20, String(state.hands[1].length))
}

// 场景 B：0 叫，1 抢，2 不抢，0 反抢 → 0 当地主，x4
{
  const { room, state } = fresh()
  act(room, state, 0, { call: true })
  act(room, state, 1, { rob: true })
  act(room, state, 2, { rob: false })
  act(room, state, 0, { rob: true })
  check('B 地主是 0（反抢成功）', state.landlord === 0, String(state.landlord))
  check('B 倍数 x4', state.multiplier === 4, String(state.multiplier))
  check('B 构成里两个抢地主', state.parts.filter(p=>p.label==='抢地主').length === 2, JSON.stringify(state.parts))
}

// 场景 C：没人抢 → 叫的人当地主 x1
{
  const { room, state } = fresh()
  act(room, state, 0, { call: true })
  act(room, state, 1, { rob: false })
  act(room, state, 2, { rob: false })
  check('C 没人抢 → 0 当地主', state.landlord === 0, String(state.landlord))
  check('C 倍数 x1', state.multiplier === 1, String(state.multiplier))
}

// 场景 D：连续抢到上限 3 次 → x8，且不再继续
{
  const { room, state } = fresh()
  act(room, state, 0, { call: true })
  act(room, state, 1, { rob: true })   // x2 候选 1
  act(room, state, 2, { rob: true })   // x4 候选 2
  act(room, state, 0, { rob: true })   // x8 候选 0
  check('D 三次抢后进入对局', state.phase === 'playing', state.phase)
  check('D 倍数 x8', state.multiplier === 8, String(state.multiplier))
  check('D 地主是 0', state.landlord === 0, String(state.landlord))
}

// 场景 E：三家都不叫 → 重新发牌
{
  const { room, state } = fresh()
  act(room, state, 0, { call: false })
  act(room, state, 1, { call: false })
  act(room, state, 2, { call: false })
  check('E 三家不叫后重新洗牌', state.phase === 'bidding' && state.bidIndex === 0, `${state.phase}/${state.bidIndex}`)
  check('E 手牌重新发满 17', state.hands.every(h => h.length === 17))
}

console.log(`\n${pass}/${pass+fail} passed`)
process.exit(fail ? 1 : 0)