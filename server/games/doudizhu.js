// 斗地主：服务端权威实现（发牌 / 牌型校验 / 回合 / 胜负 / 积分全在这里）
// 前端只拿到脱敏后的状态，看不到别人的手牌。
//
// 虚拟娱乐积分：底分可配，炸弹/王炸/春天各翻倍。不涉及任何充值或现金。

// 牌面：3..10 = 3..10，J=11，Q=12，K=13，A=14，2=15，小王=16，大王=17
const RANK_LABEL = {
  3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8', 9: '9', 10: '10',
  11: 'J', 12: 'Q', 13: 'K', 14: 'A', 15: '2', 16: '小王', 17: '大王',
}
const SUITS = ['♠', '♥', '♣', '♦']

let seq = 0
function makeDeck() {
  const deck = []
  for (let rank = 3; rank <= 15; rank += 1) {
    for (const suit of SUITS) {
      seq += 1
      deck.push({ id: `c${seq}`, rank, suit, label: RANK_LABEL[rank] })
    }
  }
  seq += 1
  deck.push({ id: `c${seq}`, rank: 16, suit: 'joker', label: '小王' })
  seq += 1
  deck.push({ id: `c${seq}`, rank: 17, suit: 'joker', label: '大王' })
  return deck
}

function shuffle(list, rng = Math.random) {
  const a = list.slice()
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

const byRank = (cards) => {
  const map = new Map()
  for (const c of cards) map.set(c.rank, (map.get(c.rank) || 0) + 1)
  return [...map.entries()].sort((a, b) => a[0] - b[0]) // [[rank,count]] 升序
}

// ── 牌型识别 ─────────────────────────────────────────────
// 返回 { type, rank, len } 或 null（非法牌型）
// type: single pair triple triple1 triple2 straight dstraight plane plane1 plane2 bomb rocket
export function classify(cards) {
  if (!Array.isArray(cards) || cards.length === 0) return null
  const n = cards.length
  const groups = byRank(cards)
  const counts = groups.map((g) => g[1]).sort((a, b) => a - b)
  const maxRank = groups[groups.length - 1][0]

  if (n === 1) return { type: 'single', rank: maxRank, len: 1 }
  if (n === 2) {
    if (maxRank === 17 && groups.length === 2) return { type: 'rocket', rank: 100, len: 2 }
    if (counts.length === 1) return { type: 'pair', rank: maxRank, len: 1 }
    return null
  }
  if (n === 3) return counts.length === 1 ? { type: 'triple', rank: maxRank, len: 1 } : null
  if (n === 4) {
    if (counts.length === 1) return { type: 'bomb', rank: maxRank, len: 1 }
    if (counts.length === 2 && counts.includes(3)) {
      const trip = groups.find((g) => g[1] === 3)[0]
      return { type: 'triple1', rank: trip, len: 1 }
    }
    return null
  }
  // 三带二
  if (n === 5 && counts.length === 2 && counts.includes(3) && counts.includes(2)) {
    const trip = groups.find((g) => g[1] === 3)[0]
    return { type: 'triple2', rank: trip, len: 1 }
  }
  // 顺子：>=5 张、单张连续、不含 2 和王
  if (n >= 5 && counts.every((c) => c === 1)) {
    const ranks = groups.map((g) => g[0])
    if (ranks[ranks.length - 1] <= 14 && ranks[ranks.length - 1] - ranks[0] === ranks.length - 1) {
      return { type: 'straight', rank: ranks[0], len: ranks.length }
    }
    return null
  }
  // 连对：>=3 对、连续、不含 2 和王
  if (n >= 6 && n % 2 === 0 && counts.every((c) => c === 2)) {
    const ranks = groups.map((g) => g[0])
    if (ranks[ranks.length - 1] <= 14 && ranks[ranks.length - 1] - ranks[0] === ranks.length - 1) {
      return { type: 'dstraight', rank: ranks[0], len: ranks.length }
    }
    return null
  }
  // 飞机（连续 triple），可带单/对翅膀
  const triples = groups.filter((g) => g[1] >= 3).map((g) => g[0]).sort((a, b) => a - b)
  if (triples.length >= 2) {
    // 找最长连续段
    let best = [triples[0]]
    let cur = [triples[0]]
    for (let i = 1; i < triples.length; i += 1) {
      if (triples[i] === triples[i - 1] + 1 && triples[i] <= 14) cur.push(triples[i])
      else cur = [triples[i]]
      if (cur.length > best.length) best = cur
    }
    if (best.length >= 2 && best[best.length - 1] <= 14) {
      const bodyLen = best.length * 3
      if (n === bodyLen) return { type: 'plane', rank: best[0], len: best.length }
      if (n === bodyLen + best.length) return { type: 'plane1', rank: best[0], len: best.length }
      if (n === bodyLen + best.length * 2) return { type: 'plane2', rank: best[0], len: best.length }
    }
  }
  return null
}

/** b 能否压过 a（a=null 表示自由出牌） */
export function beats(b, a) {
  if (!b) return false
  if (!a) return true
  if (b.type === 'rocket') return true
  if (a.type === 'rocket') return false
  if (b.type === 'bomb' && a.type !== 'bomb') return true
  if (a.type === 'bomb' && b.type !== 'bomb') return false
  if (b.type !== a.type) return false
  if (b.len !== a.len) return false
  return b.rank > a.rank
}

// ── 游戏状态 ─────────────────────────────────────────────
export function createState(room) {
  // 一场比赛的数据放在 room 上，跨局保留（换牌不换战绩）
  if (!room.match) {
    room.match = { rounds: [], wins: [0, 0, 0], losses: [0, 0, 0], points: [0, 0, 0] }
  }
  return {
    baseScore: 1, // 底分（房间可配）
    // 倍数构成：第 0 项固定是底分，其余都是"翻倍因子"（抢地主 / 炸弹 / 王炸 / 春天）
    parts: [{ label: '底分', times: 1 }],
    multiplier: 1,
    phase: 'bidding', // bidding | robbing | playing | over
    turn: 0,
    landlord: null,
    bottom: [], // 3 张底牌
    hands: [[], [], []],
    lastPlay: null, // { seat, cards, type, len, rank }
    passCount: 0,
    bidIndex: 0,
    // 抢地主：叫地主的人 + 剩下两人依次表态
    caller: null,
    robQueue: [],
    robIndex: 0,
    robCount: 0, // 已抢次数（上限 3，倍数最高 x8）
    robHistory: [], // 抢过的人（用来判断能不能反抢）
    candidate: null,
    playedCounts: [0, 0, 0],
    bombCount: 0,
    log: [],
    result: null,
    lastAction: null, // { seat, text, tone } —— 给前端画气泡
    scores: { 0: 0, 1: 0, 2: 0 },
  }
}

/** 记一个翻倍因子，倍数 = 所有因子相乘 */
function addFactor(state, label, times = 2) {
  state.parts.push({ label, times })
  state.multiplier = state.parts.slice(1).reduce((acc, p) => acc * p.times, 1)
}

export function start(room, state, rng) {
  const deck = shuffle(makeDeck(), rng)
  state.hands = [[], [], []]
  for (let i = 0; i < 51; i += 1) state.hands[i % 3].push(deck[i])
  state.hands.forEach((h) => h.sort((a, b) => a.rank - b.rank || a.suit.localeCompare(b.suit)))
  state.bottom = deck.slice(51)
  state.phase = 'bidding'
  state.bidIndex = 0
  state.turn = 0
  state.landlord = null
  state.lastPlay = null
  state.passCount = 0
  state.parts = [{ label: '底分', times: state.baseScore || 1 }]
  state.multiplier = 1
  state.bombCount = 0
  state.playedCounts = [0, 0, 0]
  state.caller = null
  state.robQueue = []
  state.robIndex = 0
  state.robCount = 0
  state.robHistory = []
  state.candidate = null
  state.result = null
  state.lastAction = null
  state.log = ['发牌完成，开始叫地主']
  return state
}

function pushLog(state, text) {
  state.log.push(text)
  if (state.log.length > 40) state.log.shift()
}

function seatLabel(room, i) {
  return room.seats[i]?.name || `座位${i + 1}`
}

/** 叫地主：call=true 叫，false 不叫；有人叫之后进入"抢地主"轮 */
function handleBid(room, state, seat, action) {
  if (state.phase !== 'bidding') return { ok: false, error: 'not-bidding' }
  if (seat !== state.bidIndex) return { ok: false, error: 'not-your-turn' }

  if (!action.call) {
    state.lastAction = { seat, text: '不叫' }
    pushLog(state, `${seatLabel(room, seat)} 不叫`)
    state.bidIndex = (state.bidIndex + 1) % 3
    if (state.bidIndex === 0) {
      // 三家都不叫 → 重新发牌
      start(room, state)
      pushLog(state, '三家都不叫，重新发牌')
    }
    return { ok: true }
  }

  // 有人叫了 → 其余两人依次可以抢
  state.caller = seat
  state.candidate = seat
  state.robQueue = [(seat + 1) % 3, (seat + 2) % 3]
  state.robIndex = 0
  state.robCount = 0
  state.robHistory = []
  state.phase = 'robbing'
  state.lastAction = { seat, text: '叫地主', tone: 'gold' }
  pushLog(state, `${seatLabel(room, seat)} 叫地主`)
  return { ok: true }
}

/** 抢地主：rob=true 抢（倍数 ×2，并成为新的地主候选），false 不抢 */
function handleRob(room, state, seat, action) {
  if (state.phase !== 'robbing') return { ok: false, error: 'not-robbing' }
  const current = state.robQueue[state.robIndex]
  if (seat !== current) return { ok: false, error: 'not-your-turn' }

  if (action.rob) {
    if (state.robCount >= 3) {
      // 已经抢满 3 次（倍数到 x8），不能再抢
      state.lastAction = { seat, text: '不抢' }
      pushLog(state, `${seatLabel(room, seat)} 想抢但已达上限`)
    } else {
      const prev = state.candidate
      state.candidate = seat
      state.robCount += 1
      state.robHistory.push(seat)
      addFactor(state, '抢地主', 2)
      state.lastAction = { seat, text: '抢地主', tone: 'gold' }
      pushLog(state, `${seatLabel(room, seat)} 抢地主（倍数 x${state.multiplier}）`)
      // 被抢的人有一次"反抢"回来（标准斗地主规则），次数没到上限才给
      if (prev != null && prev !== seat && !state.robHistory.includes(prev) && state.robCount < 3) {
        state.robQueue.push(prev)
      }
    }
  } else {
    state.lastAction = { seat, text: '不抢' }
    pushLog(state, `${seatLabel(room, seat)} 不抢`)
  }

  state.robIndex += 1
  if (state.robIndex >= state.robQueue.length || state.robCount >= 3) {
    const landlord = state.candidate
    state.landlord = landlord
    state.hands[landlord] = [...state.hands[landlord], ...state.bottom].sort(
      (a, b) => a.rank - b.rank || a.suit.localeCompare(b.suit),
    )
    state.phase = 'playing'
    state.turn = landlord
    pushLog(state, `${seatLabel(room, landlord)} 成为地主，拿到 3 张底牌`)
  }
  return { ok: true }
}

/** 出牌 / 不出 */
function handlePlay(room, state, seat, action) {
  if (state.phase !== 'playing') return { ok: false, error: 'not-playing' }
  if (seat !== state.turn) return { ok: false, error: 'not-your-turn' }

  // 不出
  if (action.pass) {
    if (!state.lastPlay || state.lastPlay.seat === seat) return { ok: false, error: 'cannot-pass' }
    state.passCount += 1
    state.lastAction = { seat, text: '不出' }
    pushLog(state, `${seatLabel(room, seat)} 不出`)
    state.turn = (seat + 1) % 3
    // 两家都过 → 上一手出牌者重新领出
    if (state.passCount >= 2) {
      state.lastPlay = null
      state.passCount = 0
    }
    return { ok: true }
  }

  const ids = Array.isArray(action.cards) ? action.cards : []
  const hand = state.hands[seat]
  const cards = []
  for (const id of ids) {
    const card = hand.find((c) => c.id === id)
    if (!card) return { ok: false, error: 'card-not-in-hand' }
    if (cards.includes(card)) return { ok: false, error: 'duplicate-card' }
    cards.push(card)
  }

  const combo = classify(cards)
  if (!combo) return { ok: false, error: 'bad-combo' }

  const last = state.lastPlay && state.lastPlay.seat !== seat ? state.lastPlay : null
  if (last && !beats(combo, last)) return { ok: false, error: 'too-small' }

  // 出牌成功
  state.hands[seat] = hand.filter((c) => !cards.includes(c))
  state.playedCounts[seat] += cards.length
  if (combo.type === 'bomb' || combo.type === 'rocket') {
    state.bombCount += 1
    addFactor(state, combo.type === 'bomb' ? '炸弹' : '王炸', 2)
    state.lastAction = { seat, text: combo.type === 'bomb' ? '炸弹！' : '王炸！', tone: 'danger' }
    pushLog(state, `${seatLabel(room, seat)} 放了${combo.type === 'bomb' ? '炸弹' : '王炸'}，倍数翻倍`)
  }

  state.lastPlay = { seat, cards, type: combo.type, len: combo.len, rank: combo.rank }
  state.passCount = 0
  if (!state.lastAction || state.lastAction.seat !== seat) state.lastAction = { seat, text: '出牌' }
  pushLog(state, `${seatLabel(room, seat)} 出：${cards.map((c) => c.label).join(' ')}`)

  // 出完 → 结束
  if (state.hands[seat].length === 0) {
    finishGame(room, state, seat)
    return { ok: true }
  }

  state.turn = (seat + 1) % 3
  return { ok: true }
}

function finishGame(room, state, winner) {
  state.phase = 'over'
  state.turn = -1
  const landlord = state.landlord
  const landlordWon = winner === landlord
  const farmers = [0, 1, 2].filter((i) => i !== landlord)

  // 春天：农民一张没出（地主赢）；反春天：地主只出过一手（农民赢）
  const farmersPlayed = farmers.reduce((sum, i) => sum + state.playedCounts[i], 0)
  let springText = ''
  if (landlordWon && farmersPlayed === 0) {
    addFactor(state, '春天', 2)
    springText = '春天'
  } else if (!landlordWon && state.playedCounts[landlord] <= 1) {
    addFactor(state, '反春天', 2)
    springText = '反春天'
  }

  const unit = (state.baseScore || 1) * state.multiplier
  const deltas = { 0: 0, 1: 0, 2: 0 }
  if (landlordWon) {
    deltas[landlord] = unit * 2
    for (const f of farmers) deltas[f] = -unit
  } else {
    deltas[landlord] = -unit * 2
    for (const f of farmers) deltas[f] = unit
  }
  for (const i of [0, 1, 2]) {
    state.scores[i] += deltas[i]
    // 一场比赛的累计（跨局保留在 room.match 上）
    room.match.points[i] += deltas[i]
    if (landlordWon === (i === landlord)) room.match.wins[i] += 1
    else room.match.losses[i] += 1
  }
  room.match.rounds.push({
    n: room.match.rounds.length + 1,
    landlord,
    landlordWon,
    spring: springText,
    multiplier: state.multiplier,
    parts: state.parts.map((p) => ({ ...p })),
    deltas: { ...deltas },
  })

  state.result = {
    winner,
    landlord,
    landlordWon,
    spring: springText,
    multiplier: state.multiplier,
    parts: state.parts.map((p) => ({ ...p })),
    deltas,
    scores: { ...state.scores },
    summary: `${landlordWon ? '地主' : '农民'}胜 · 倍数 x${state.multiplier}${springText ? ' · ' + springText : ''}`,
  }
  pushLog(state, `本局结束：${state.result.summary}`)
}

// ── AI / 托管 ────────────────────────────────────────────
export function activeSeat(state) {
  if (!state) return -1
  if (state.phase === 'bidding') return state.bidIndex
  if (state.phase === 'robbing') return state.robQueue[state.robIndex] ?? -1
  if (state.phase === 'playing') return state.turn
  return -1
}

// 基础策略：叫地主看大牌，跟牌找"能压过的最小牌型"，压不过就过
export function botAction(room, state, seat) {
  if (!state) return null

  if (state.phase === 'bidding') {
    const hand = state.hands[seat]
    const jokers = hand.filter((c) => c.rank >= 16).length
    const twos = hand.filter((c) => c.rank === 15).length
    const hasBomb = byRank(hand).some((g) => g[1] === 4)
    return { call: jokers > 0 || twos >= 2 || hasBomb }
  }

  // 抢地主：牌好就抢（和叫地主的判断一致，略保守）
  if (state.phase === 'robbing') {
    const hand = state.hands[seat]
    const jokers = hand.filter((c) => c.rank >= 16).length
    const hasBomb = byRank(hand).some((g) => g[1] === 4)
    return { rob: jokers >= 1 || hasBomb }
  }

  if (state.phase !== 'playing') return null
  const hand = state.hands[seat]
  if (!hand || hand.length === 0) return null
  const groups = byRank(hand)
  const pick = (rank, count) => hand.filter((c) => c.rank === rank).slice(0, count)
  const rocketIds = () => hand.filter((c) => c.rank >= 16).map((c) => c.id)
  const hasRocket = () => hand.some((c) => c.rank === 17) && hand.some((c) => c.rank === 16)

  const last = state.lastPlay && state.lastPlay.seat !== seat ? state.lastPlay : null
  const level = room.difficulty || 'normal'

  // 普通/困难：能一把走完就直接走完（这是最明显的棋力差距）
  if (level !== 'easy') {
    const whole = classify(hand)
    if (whole && (!last || beats(whole, last))) return { cards: hand.map((c) => c.id) }
  }

  // 困难：农民不压自己的队友（队友正领先时让过）
  if (level === 'hard' && state.landlord != null && seat !== state.landlord && last) {
    const isTeammate = last.seat !== state.landlord && last.seat !== seat
    if (isTeammate) return { pass: true }
  }

  // 困难：下家只剩 1 张时，用最大的牌去顶他（单张局面）
  if (level === 'hard' && last && last.type === 'single') {
    const nextSeat = (seat + 1) % 3
    if (state.hands[nextSeat] && state.hands[nextSeat].length === 1) {
      const biggest = hand[hand.length - 1]
      if (biggest && biggest.rank > last.rank) return { cards: [biggest.id] }
    }
  }

  // 领出：出最小的单张（保守，不会拆大牌）
  if (!last) return { cards: [hand[0].id] }

  if (last.type === 'single') {
    const g = groups.find(([r]) => r > last.rank)
    if (g) return { cards: pick(g[0], 1).map((c) => c.id) }
  }
  if (last.type === 'pair') {
    const g = groups.find(([r, c]) => c >= 2 && r > last.rank)
    if (g) return { cards: pick(g[0], 2).map((c) => c.id) }
  }
  if (last.type === 'triple' || last.type === 'triple1' || last.type === 'triple2') {
    const g = groups.find(([r, c]) => c >= 3 && r > last.rank)
    if (g) {
      let cards = pick(g[0], 3)
      if (last.type === 'triple1') {
        const extra = hand.find((c) => c.rank !== g[0])
        if (!extra) return { pass: true }
        cards = [...cards, extra]
      } else if (last.type === 'triple2') {
        const pairGroup = groups.find(([r, c]) => c >= 2 && r !== g[0])
        if (!pairGroup) return { pass: true }
        cards = [...cards, ...pick(pairGroup[0], 2)]
      }
      return { cards: cards.map((c) => c.id) }
    }
  }

  // 炸弹 / 王炸兜底
  if (last.type === 'bomb') {
    const bigger = groups.find(([r, c]) => c === 4 && r > last.rank)
    if (bigger) return { cards: pick(bigger[0], 4).map((c) => c.id) }
  } else if (last.type !== 'rocket') {
    const bomb = groups.find(([, c]) => c === 4)
    if (bomb) return { cards: pick(bomb[0], 4).map((c) => c.id) }
  }
  if (last.type !== 'rocket' && hasRocket()) return { cards: rocketIds() }

  return { pass: true }
}

export default {
  id: 'doudizhu',
  name: '斗地主',
  seats: 3,
  codeLength: 4,
  minSeats: 3,

  createState,
  start,
  activeSeat,
  botAction,

  action(room, state, seat, action) {
    if (state.phase === 'bidding') return handleBid(room, state, seat, action)
    if (state.phase === 'robbing') return handleRob(room, state, seat, action)
    if (state.phase === 'playing') return handlePlay(room, state, seat, action)
    return { ok: false, error: 'game-over' }
  },

  // 脱敏：观战者 / 其他玩家只能看到"剩几张"，看不到具体牌
  publicState(room, state, viewer) {
    const mySeat = room.seats.find((s) => s.playerId === viewer.playerId)?.index ?? -1
    const isPlayer = mySeat >= 0
    const revealed = state.phase === 'over'

    return {
      phase: state.phase,
      turn: state.turn,
      // 叫地主阶段 turn 不是行动者，统一用 activeSeat 给前端判断"轮到谁"
      activeSeat: activeSeat(state),
      bidIndex: state.phase === 'bidding' ? state.bidIndex : null,
      // 抢地主轮到谁
      robSeat: state.phase === 'robbing' ? state.robQueue[state.robIndex] ?? null : null,
      caller: state.caller,
      candidate: state.candidate,
      landlord: state.landlord,
      multiplier: state.multiplier,
      // 倍数构成（底分 + 各个翻倍因子），前端直接展示
      parts: state.parts.map((p) => ({ ...p })),
      baseScore: state.baseScore,
      scores: state.scores,
      // 一场比赛：逐局战绩 + 每人胜负/总积分（跨局累积，存 room.match）
      match: room.match
        ? {
            rounds: room.match.rounds.map((r) => ({ ...r })),
            wins: [...room.match.wins],
            losses: [...room.match.losses],
            points: [...room.match.points],
          }
        : null,
      bottom: revealed ? state.bottom : state.bottom.map(() => null),
      lastPlay: state.lastPlay
        ? { seat: state.lastPlay.seat, type: state.lastPlay.type, cards: state.lastPlay.cards }
        : null,
      seats: state.hands.map((hand, i) => ({
        index: i,
        name: seatLabel(room, i),
        isLandlord: state.landlord === i,
        count: hand.length,
        // 只有自己看得到自己的手牌；对局结束后全部亮出
        hand: revealed || i === mySeat ? hand : hand.map(() => null),
        isBot: Boolean(room.seats[i]?.isBot),
      })),
      mySeat: isPlayer ? mySeat : -1,
      log: state.log,
      lastAction: state.lastAction,
      result: state.result,
      // 给前端提示当前该能做什么
      canPass: Boolean(state.lastPlay && state.lastPlay.seat !== state.turn),
    }
  },

  isOver(state) {
    return state.phase === 'over'
  },
}
