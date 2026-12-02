import doudizhu, { botAction, activeSeat } from '../games/doudizhu.js'

for (const level of ['easy', 'normal', 'hard']) {
  let ok = 0, bad = 0, rounds = 5
  for (let g = 0; g < rounds; g += 1) {
    const room = { code: 'X', difficulty: level, seats: [0,1,2].map(i => ({ index: i, name: 'AI-'+i, isBot: true, playerId: null })) }
    const state = doudizhu.createState(room)
    doudizhu.start(room, state)
    let steps = 0, error = null
    while (state.phase !== 'over' && steps < 800) {
      const seat = activeSeat(state)
      const action = botAction(room, state, seat)
      const res = doudizhu.action(room, state, seat, action)
      if (!res.ok) { error = res.error + ' @' + steps; break }
      steps += 1
    }
    const sum = state.result ? state.result.deltas[0] + state.result.deltas[1] + state.result.deltas[2] : 999
    if (state.phase === 'over' && !error && sum === 0) ok += 1
    else { bad += 1; console.log(`  ${level} 失败: phase=${state.phase} err=${error} steps=${steps} sum=${sum}`) }
  }
  console.log(`${level}: ${ok}/${rounds} 局正常打完（合法出牌 + 零和）`)
}