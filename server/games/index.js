// 游戏注册表：加游戏 = 在这里加一行 + 在 games/ 下加一个模块。
// 每个模块需要提供：id/name/seats/codeLength、createState/start/action/publicState
// 可选：activeSeat(state) / botAction(room, state, seat) —— 给"单机 AI / 掉线托管"用

import doudizhu from './doudizhu.js'

const games = {
  doudizhu,
}

/** 给前端用的目录（不含任何服务端逻辑） */
export const GAME_CATALOG = Object.values(games).map((g) => ({
  id: g.id,
  name: g.name,
  seats: g.seats,
  codeLength: g.codeLength || 4,
  available: true,
}))

export default games
