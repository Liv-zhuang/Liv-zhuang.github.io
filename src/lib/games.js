// 游戏广场的游戏清单。
// 加游戏只改这个文件：加一条 { id, name, desc, status }；
// 做完后把 status 从 'soon' 改成 'live' 并补上 href。
// 诚实原则：status !== 'live' 的一律不可进，界面显示"即将上线"。

import { HASH_PLAY } from './route'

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
    art: 'tile2048',
  },
  {
    id: 'minesweeper',
    name: { zh: '扫雷', en: 'Minesweeper' },
    desc: {
      zh: '靠推理排雷，别踩到那一下。',
      en: 'Deduce where the mines are — just don’t step on one.',
    },
    status: 'soon',
    art: 'minesweeper',
  },
  {
    id: 'sudoku',
    name: { zh: '数独', en: 'Sudoku' },
    desc: {
      zh: '九宫格里填数字，每行每列每个三乘三都不许重复。',
      en: 'Fill the grid so every row, column and 3×3 box has no repeats.',
    },
    status: 'soon',
    art: 'sudoku',
  },
]

export const LIVE_COUNT = GAMES.filter((g) => g.status === 'live').length
export const SOON_COUNT = GAMES.filter((g) => g.status === 'soon').length
