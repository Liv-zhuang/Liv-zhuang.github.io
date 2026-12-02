// 扫雷纯逻辑：无 React 依赖，可单测。
// 约定：board 是长度 rows*cols 的一维数组，cell = { mine, revealed, flagged, adjacent }

export const ROWS = 9
export const COLS = 9
export const MINES = 10

export function createEmptyBoard(rows = ROWS, cols = COLS) {
  return Array.from({ length: rows * cols }, () => ({
    mine: false,
    revealed: false,
    flagged: false,
    adjacent: 0,
  }))
}

export function neighborIndexes(index, rows = ROWS, cols = COLS) {
  const r = Math.floor(index / cols)
  const c = index % cols
  const out = []
  for (let dr = -1; dr <= 1; dr += 1) {
    for (let dc = -1; dc <= 1; dc += 1) {
      if (dr === 0 && dc === 0) continue
      const nr = r + dr
      const nc = c + dc
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue
      out.push(nr * cols + nc)
    }
  }
  return out
}

function shuffle(array, rand) {
  const out = array.slice()
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

// 第一次点击之后才布雷，并且保证首点及其周围 8 格没有雷（经典规则，第一下永远安全）
export function plantMines(board, mineCount = MINES, safeIndex = 0, rows = ROWS, cols = COLS, rand = Math.random) {
  const safe = new Set([safeIndex, ...neighborIndexes(safeIndex, rows, cols)])
  let candidates = board.map((_, i) => i).filter((i) => !safe.has(i))
  // 极端情况下（棋盘太小）忽略安全区，保证雷数够
  if (candidates.length < mineCount) candidates = board.map((_, i) => i).filter((i) => i !== safeIndex)
  const picked = new Set(shuffle(candidates, rand).slice(0, mineCount))

  const withMines = board.map((cell, i) => ({ ...cell, mine: picked.has(i) }))
  return withMines.map((cell, i) => ({
    ...cell,
    adjacent: cell.mine ? 0 : neighborIndexes(i, rows, cols).filter((n) => withMines[n].mine).length,
  }))
}

export function revealCell(board, index, rows = ROWS, cols = COLS) {
  const target = board[index]
  if (!target || target.revealed || target.flagged) return { board, hitMine: false, revealedAny: 0 }

  if (target.mine) {
    return {
      board: board.map((c) => (c.mine ? { ...c, revealed: true } : c)),
      hitMine: true,
      revealedAny: 1,
    }
  }

  const next = board.slice()
  const stack = [index]
  const seen = new Set()
  let revealedAny = 0

  while (stack.length > 0) {
    const i = stack.pop()
    if (seen.has(i)) continue
    seen.add(i)
    const cell = next[i]
    if (!cell || cell.revealed || cell.flagged || cell.mine) continue
    next[i] = { ...cell, revealed: true }
    revealedAny += 1
    if (cell.adjacent === 0) {
      for (const n of neighborIndexes(i, rows, cols)) {
        if (!next[n].revealed && !next[n].flagged && !next[n].mine) stack.push(n)
      }
    }
  }

  return { board: next, hitMine: false, revealedAny }
}

export function toggleFlag(board, index) {
  const cell = board[index]
  if (!cell || cell.revealed) return board
  const next = board.slice()
  next[index] = { ...cell, flagged: !cell.flagged }
  return next
}

export function flagCount(board) {
  return board.filter((c) => c.flagged).length
}

export function isWon(board) {
  return board.every((c) => c.mine || c.revealed)
}

export function revealAllMines(board) {
  return board.map((c) => (c.mine ? { ...c, revealed: true } : c))
}
