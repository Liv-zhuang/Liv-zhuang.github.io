export const SIZE = 4

export function emptyBoard() {
  return Array.from({ length: SIZE }, () => Array(SIZE).fill(0))
}

function clone(board) {
  return board.map((row) => row.slice())
}

// 单行向左滑动并合并：一次移动里，同一个数字只能参与一次合并
export function slideLine(line) {
  const tiles = line.filter((v) => v !== 0)
  const out = []
  let gained = 0
  for (let i = 0; i < tiles.length; i += 1) {
    if (i + 1 < tiles.length && tiles[i] === tiles[i + 1]) {
      const merged = tiles[i] * 2
      out.push(merged)
      gained += merged
      i += 1
    } else {
      out.push(tiles[i])
    }
  }
  while (out.length < SIZE) out.push(0)
  return { line: out, gained }
}

export function move(board, dir) {
  const next = emptyBoard()
  let gained = 0

  if (dir === 'left' || dir === 'right') {
    for (let r = 0; r < SIZE; r += 1) {
      const row = board[r]
      const source = dir === 'left' ? row.slice() : row.slice().reverse()
      const res = slideLine(source)
      const line = dir === 'left' ? res.line : res.line.slice().reverse()
      next[r] = line
      gained += res.gained
    }
  } else if (dir === 'up' || dir === 'down') {
    for (let c = 0; c < SIZE; c += 1) {
      const col = board.map((row) => row[c])
      const source = dir === 'up' ? col : col.reverse()
      const res = slideLine(source)
      const line = dir === 'up' ? res.line : res.line.reverse()
      for (let r = 0; r < SIZE; r += 1) next[r][c] = line[r]
      gained += res.gained
    }
  } else {
    return { board: clone(board), gained: 0, moved: false }
  }

  const moved = next.some((row, r) => row.some((v, c) => v !== board[r][c]))
  return moved ? { board: next, gained, moved: true } : { board: clone(board), gained: 0, moved: false }
}

export function emptyCells(board) {
  const cells = []
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      if (board[r][c] === 0) cells.push([r, c])
    }
  }
  return cells
}

export function addRandomTile(board, rand = Math.random) {
  const cells = emptyCells(board)
  if (cells.length === 0) return clone(board)
  const [r, c] = cells[Math.floor(rand() * cells.length)]
  const next = clone(board)
  next[r][c] = rand() < 0.9 ? 2 : 4
  return next
}

export function startBoard(rand = Math.random) {
  return addRandomTile(addRandomTile(emptyBoard(), rand), rand)
}

export function isGameOver(board) {
  if (emptyCells(board).length > 0) return false
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      const v = board[r][c]
      if (r + 1 < SIZE && board[r + 1][c] === v) return false
      if (c + 1 < SIZE && board[r][c + 1] === v) return false
    }
  }
  return true
}

export function hasWon(board) {
  return board.some((row) => row.some((v) => v >= 2048))
}
