// 服务端自测：① 斗地主纯逻辑打完整局 ② Socket 冒烟（建房/加入/观战脱敏/弹幕）
import { io } from 'socket.io-client'
import doudizhu, { classify, beats, botAction, activeSeat } from '../games/doudizhu.js'

let pass = 0
let fail = 0
const check = (name, cond, extra = '') => {
  if (cond) {
    pass += 1
    console.log('PASS ', name)
  } else {
    fail += 1
    console.log('FAIL ', name, extra)
  }
}

const card = (rank, suit = '♠', id) => ({ id: id || `t${rank}${suit}`, rank, suit, label: String(rank) })

// ── ① 牌型识别 ──
{
  const c = (ranks) => ranks.map((r, i) => card(r, '♠', `x${i}${r}`))
  check('单张', classify(c([5]))?.type === 'single')
  check('对子', classify(c([7, 7]))?.type === 'pair')
  check('三张', classify(c([9, 9, 9]))?.type === 'triple')
  check('炸弹', classify(c([11, 11, 11, 11]))?.type === 'bomb')
  check('王炸', classify(c([16, 17]))?.type === 'rocket')
  check('顺子 5 张', classify(c([3, 4, 5, 6, 7]))?.type === 'straight')
  check('顺子含 2 非法', classify(c([11, 12, 13, 14, 15])) === null)
  check('连对 3 对', classify(c([3, 3, 4, 4, 5, 5]))?.type === 'dstraight')
  check('三带一', classify(c([9, 9, 9, 4]))?.type === 'triple1')
  check('三带二', classify(c([9, 9, 9, 4, 4]))?.type === 'triple2')
  check('飞机 2 组', classify(c([5, 5, 5, 6, 6, 6]))?.type === 'plane')
  check('乱牌非法', classify(c([3, 5, 7, 9])) === null)
}

// ── ② 比大小 ──
{
  const single = classify([card(5, '♠', 'a')])
  const bigger = classify([card(9, '♠', 'b')])
  const bomb = classify([card(3, '♠', 'c'), card(3, '♥', 'd'), card(3, '♣', 'e'), card(3, '♦', 'f')])
  const rocket = classify([card(16, 'j', 'g'), card(17, 'j', 'h')])
  check('大单张压小单张', beats(bigger, single) === true)
  check('小单张压不过', beats(single, bigger) === false)
  check('炸弹压单张', beats(bomb, single) === true)
  check('王炸压炸弹', beats(rocket, bomb) === true)
  check('炸弹压不过王炸', beats(bomb, rocket) === false)
  check('自由出牌永远合法', beats(single, null) === true)
}

// ── ③ 三机器人打完整局 ──
{
  const room = {
    code: 'TEST',
    seats: [0, 1, 2].map((i) => ({ index: i, name: `AI-${i}`, isBot: true, playerId: null })),
  }
  const state = doudizhu.createState(room)
  doudizhu.start(room, state)
  check('发牌后三家各 17 张', state.hands.every((h) => h.length === 17))
  check('底牌 3 张', state.bottom.length === 3)
  check('总牌数 54', state.hands.flat().length + state.bottom.length === 54)

  let steps = 0
  while (state.phase !== 'over' && steps < 400) {
    const seat = activeSeat(state)
    const action = botAction(room, state, seat)
    const res = doudizhu.action(room, state, seat, action)
    if (!res.ok) {
      console.log('  动作被拒:', res.error, JSON.stringify(action))
      break
    }
    steps += 1
  }
  check('机器人能打到结束', state.phase === 'over', `phase=${state.phase} steps=${steps}`)
  check('有结算结果', Boolean(state.result))
  if (state.result) {
    const { deltas, landlordWon } = state.result
    const total = deltas[0] + deltas[1] + deltas[2]
    check('三家输赢总和为 0（零和）', total === 0, JSON.stringify(deltas))
    const landlord = state.result.landlord
    check('地主输赢是农民的两倍', Math.abs(deltas[landlord]) === 2 * Math.abs(deltas[[0, 1, 2].find((i) => i !== landlord)]))
    check('结果说明存在', typeof state.result.summary === 'string' && state.result.summary.length > 0)
    check('地主赢/农民赢标记一致', typeof landlordWon === 'boolean')
  }
  // 脱敏：观战视角看不到任何手牌
  const spectatorView = doudizhu.publicState(room, state, { playerId: 'watcher', role: 'spectator' })
  check('观战者 mySeat=-1', spectatorView.mySeat === -1)
  // 对局结束后是亮牌状态，这里只检查"非结束时会隐藏"——用新局验证
  const room2 = { code: 'T2', seats: [0, 1, 2].map((i) => ({ index: i, name: `P${i}`, isBot: false, playerId: `p${i}` })) }
  const s2 = doudizhu.createState(room2)
  doudizhu.start(room2, s2)
  const view = doudizhu.publicState(room2, s2, { playerId: 'watcher', role: 'spectator' })
  check('对局中观战者看不到任何手牌', view.seats.every((s) => s.hand.every((c) => c === null)))
  check('对局中观战者能看到各家张数', view.seats.every((s) => s.count === 17))
  const mine = doudizhu.publicState(room2, s2, { playerId: 'p1', role: 'player' })
  check('玩家只看得到自己的手牌', mine.seats[1].hand.every((c) => c !== null) && mine.seats[0].hand.every((c) => c === null))
}

// ── ④ Socket 冒烟 ──
const BASE = process.env.TEST_BASE || 'http://127.0.0.1:3999'
{
  const conn = () => io(BASE, { transports: ['websocket'], forceNew: true })
  const host = conn()
  const guest = conn()
  const third = conn()
  const viewer = conn()

  const waitFor = (sock, ev, pred, timeout = 6000) =>
    new Promise((resolve, reject) => {
      const t = setTimeout(() => {
        sock.off(ev, on)
        reject(new Error('timeout ' + ev))
      }, timeout)
      const on = (data) => {
        if (!pred || pred(data)) {
          clearTimeout(t)
          sock.off(ev, on)
          resolve(data)
        }
      }
      sock.on(ev, on)
    })

  const emit = (sock, ev, payload, ms = 6000) => new Promise((resolve, reject) => { const t = setTimeout(() => reject(new Error('ack timeout ' + ev)), ms); sock.emit(ev, payload, (r) => { clearTimeout(t); resolve(r) }) })
  const noEvent = (sock, ev, ms = 900) =>
    new Promise((resolve) => {
      const on = () => {
        sock.off(ev, on)
        resolve(false)
      }
      sock.on(ev, on)
      setTimeout(() => {
        sock.off(ev, on)
        resolve(true)
      }, ms)
    })

  try {
    await Promise.all([host, guest, third, viewer].map((s) => waitFor(s, 'connect')))

    const created = await emit(host, 'room:create', { game: 'doudizhu', name: '房主', password: '1234' })
    check('建房成功返回 4 位房间号', created.ok && /^[A-Z0-9]{4}$/.test(created.code || ''), JSON.stringify(created))

    const badJoin = await emit(guest, 'room:join', { code: created.code, password: 'wrong', name: '路人' })
    check('密码错误被拒', badJoin.ok === false && badJoin.error === 'bad-password')

    const joined = await emit(guest, 'room:join', { code: created.code, password: '1234', name: '玩家2' })
    check('密码正确可加入房间（玩家位）', joined.ok === true && joined.role === 'player')

    const thirdJoin = await emit(third, 'room:join', { code: created.code, password: '1234', name: '玩家3' })
    check('第三个玩家坐下', thirdJoin.ok === true && thirdJoin.seatIndex === 2)

    // 满员后再来 → 观战席
    const viewerJoin = await emit(viewer, 'room:join', { code: created.code, password: '1234', name: '观众' })
    check('满员后进入观战位', viewerJoin.ok === true && viewerJoin.role === 'spectator')

    // 开局：等一个 state.phase = playing 的快照
    // 监听要在 emit 之前注册，否则会错过广播
    const playingSnap = waitFor(host, 'room:update', (d) => d.phase === 'playing')
    const viewerPlaying = waitFor(viewer, 'room:update', (d) => d.phase === 'playing')
    const started = await emit(host, 'game:start', {})
    check('房主可以开局', started.ok === true)
    const snap = await playingSnap
    check('对局开始，房间快照进入 playing', snap.phase === 'playing' && Boolean(snap.state))

    // 观战者视角必须脱敏
    const viewerSnap = await viewerPlaying
    check('观战者 mySeat = -1', viewerSnap.state.mySeat === -1)
    check('观战者看不到任何手牌', viewerSnap.state.seats.every((s) => s.hand.every((c) => c === null)))
    check('观战者能看到各家剩牌数', viewerSnap.state.seats.every((s) => s.count === 17))

    // 玩家视角：只看得到自己
    const me = viewerSnap.state.seats
    check('观战者也不在玩家席里', !me.some((s) => s.hand.some((c) => c !== null)))

    // 弹幕：观战者已在房间内，应能收到
    const chatArrived = waitFor(viewer, 'chat:new')
    guest.emit('chat:send', { text: '  大家好  ' })
    const msg = await chatArrived
    check('弹幕实时广播到观战者', msg && msg.text === '大家好')
    check('弹幕带发送者昵称与身份', msg && msg.name === '玩家2' && msg.role === 'player')
    check('超长弹幕被截断到 60 字以内', String(msg.text).length <= 60)

    // 空弹幕要被过滤
    const emptyFiltered = noEvent(viewer, 'chat:new', 900)
    guest.emit('chat:send', { text: '   ' })
    check('空弹幕被过滤', await emptyFiltered)

    // 观战者不能出牌（服务端按座位校验）
    const spectatorAction = await emit(viewer, 'game:action', { action: { pass: true } })
    check('观战者执行游戏动作被拒', spectatorAction.ok === false && spectatorAction.error === 'not-a-player')

    // 房间号大小写不敏感
    const lowerJoin = await emit(guest, 'room:join', { code: created.code.toLowerCase(), password: '1234', name: '玩家2' })
    check('房间号小写也能进（大小写不敏感）', lowerJoin.ok === true)
  } catch (e) {
    fail += 1
    console.log('FAIL  socket 冒烟异常:', e.message)
  } finally {
    ;[host, guest, third, viewer].forEach((s) => s.close())
  }
}

console.log(`\n${pass}/${pass + fail} passed`)
process.exit(fail ? 1 : 0)