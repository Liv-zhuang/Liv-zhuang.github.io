// 游戏广场的游戏清单。
// 加游戏只改这个文件：加一条 { id, name, desc, status }；
// 做完后把 status 从 'soon' 改成 'live' 并补上 href。
// 诚实原则：status !== 'live' 的一律不可进，界面显示"即将上线"。
//
// 两类入口：
//   - 站内小游戏（2048 / 扫雷 / 数独）：href 是 hash 路由
//   - 房间联机牌类（斗地主等）：href 指向 /room-games/ 静态页，右边显示"房间联机"

import { HASH_MINES, HASH_PLAY, HASH_RUNNER, HASH_SUDOKU } from './route'

export const GAMES = [
  {
    id: '2048',
    name: { zh: '2048', en: '2048' },
    desc: {
      zh: '方向键推合数字，凑到 2048。成绩进联机排行榜。',
      en: 'Push tiles, merge numbers, reach 2048. Scores go to the leaderboard.',
    },
    status: 'live',
    href: HASH_PLAY,
    board: '2048',
    art: 'tile2048',
  },
  {
    id: 'runner',
    name: { zh: '霓虹地铁跑酷', en: 'Metro Rush' },
    desc: {
      zh: '三车道 3D 无限跑酷：换道、跳跃、滑铲，五种道具，被稽查员追。',
      en: '3D endless runner: dodge, jump, slide, five power-ups — and a guard on your tail.',
    },
    status: 'live',
    href: HASH_RUNNER,
    board: 'metro',
    art: 'runner',
  },
  {
    id: 'minesweeper',
    name: { zh: '扫雷', en: 'Minesweeper' },
    desc: {
      zh: '9×9 十颗雷，靠推理排掉它们。左键翻格，右键插旗。',
      en: '9×9 with ten mines. Left-click to dig, right-click to flag.',
    },
    status: 'live',
    href: HASH_MINES,
    board: 'mines',
    art: 'minesweeper',
  },
  {
    id: 'sudoku',
    name: { zh: '数独', en: 'Sudoku' },
    desc: {
      zh: '九宫格里填数字，每行每列每个三乘三都不许重复。',
      en: 'Fill the grid so every row, column and 3×3 box has no repeats.',
    },
    status: 'live',
    href: HASH_SUDOKU,
    board: 'sudoku',
    art: 'sudoku',
  },
  {
    id: 'doudizhu',
    name: { zh: '斗地主', en: 'Dou Dizhu' },
    desc: {
      zh: '3 人房间游戏：叫地主、炸弹翻倍、积分结算。支持密码房间和观战。',
      en: '3-player room game: bid for landlord, bombs double the stake. Password rooms and spectators supported.',
    },
    status: 'live',
    href: '/room-games/index.html?game=doudizhu',
    foot: 'room',
    art: 'doudizhu',
  },
  {
    id: 'guandan',
    name: { zh: '掼蛋', en: 'Guandan' },
    desc: {
      zh: '4 人两副牌、两两搭档，进贡还贡、级牌升级。',
      en: 'Four players, two decks, fixed partners, tribute and level-up rules.',
    },
    status: 'soon',
    foot: 'room',
    art: 'guandan',
  },
  {
    id: 'holdem',
    name: { zh: '德州扑克', en: "Texas Hold'em" },
    desc: {
      zh: '2~10 人，盲注与翻牌、转牌、河牌。全部是虚拟娱乐筹码。',
      en: '2–10 players with blinds, flop, turn and river. Virtual chips only.',
    },
    status: 'soon',
    foot: 'room',
    art: 'holdem',
  },
  {
    id: 'mahjong',
    name: { zh: '红中麻将', en: 'Red-Center Mahjong' },
    desc: {
      zh: '红中当癞子，可吃碰杠胡，按番型结算积分。',
      en: 'Red center as a wildcard, with chi/pon/kong and fan-based scoring.',
    },
    status: 'soon',
    foot: 'room',
    art: 'mahjong',
  },
]

export const LIVE_COUNT = GAMES.filter((g) => g.status === 'live').length
export const SOON_COUNT = GAMES.filter((g) => g.status === 'soon').length
