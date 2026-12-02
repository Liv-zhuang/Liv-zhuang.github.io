// 带身份的方块模型：每个方块有稳定的 id，移动时只改 (r, c)，
// 由 CSS transform 负责补间 —— 这样才有真正的"滑动"动画。
// 纯数字网格做不到这一点（React 认不出"这一格是上一格滑过来的")。

export const SIZE = 4

let counter = 0
function newId() {
  counter += 1
  return `t${counter}`
}

export function makeTile(value, r, c) {
  return { id: newId(), value, r, c }
}

export function boardFromTiles(tiles) {
  const board = Array.from({ length: SIZE }, () => Array(SIZE).fill(0))
  for (const t of tiles) board[t.r][t.c] = t.value
  return board
}

export function emptyCellsOf(tiles) {
  const used = new Set(tiles.map((t) => t.r * SIZE + t.c))
  const cells = []
  for (let i = 0; i < SIZE * SIZE; i += 1) {
    if (!used.has(i)) cells.push([Math.floor(i / SIZE), i % SIZE])
  }
  return cells
}

// 在随机空格生成一个新方块；返回 { tiles, spawned }
export function spawnTile(tiles, rand = Math.random) {
  const cells = emptyCellsOf(tiles)
  if (cells.length === 0) return { tiles, spawned: null }
  const [r, c] = cells[Math.floor(rand() * cells.length)]
  const spawned = makeTile(rand() < 0.9 ? 2 : 4, r, c)
  return { tiles: [...tiles, spawned], spawned }
}

export function startTiles(rand = Math.random) {
  const first = spawnTile([], rand)
  return spawnTile(first.tiles, rand).tiles
}

// 每一行/列，从"墙"那一侧往外的格子顺序
function linesOf(dir) {
  const lines = []
  for (let i = 0; i < SIZE; i += 1) {
    const line = []
    for (let k = 0; k < SIZE; k += 1) {
      if (dir === 'left') line.push([i, k])
      else if (dir === 'right') line.push([i, SIZE - 1 - k])
      else if (dir === 'up') line.push([k, i])
      else line.push([SIZE - 1 - k, i])
    }
    lines.push(line)
  }
  return lines
}

// 移动一次：返回最终方块、滑走就消失的"残影"、合并点、得分
export function moveTiles(tiles, dir) {
  const grid = Array.from({ length: SIZE }, () => Array(SIZE).fill(null))
  for (const t of tiles) grid[t.r][t.c] = t

  const survivors = []
  const merged = []
  const ghosts = []
  const merges = []
  let gained = 0
  let moved = false

  for (const line of linesOf(dir)) {
    const seq = []
    for (const [r, c] of line) {
      const t = grid[r][c]
      if (t) seq.push(t)
    }

    // 先压紧，再合并相同数字（每格一次）
    const slots = []
    for (const t of seq) {
      const last = slots[slots.length - 1]
      if (last && !last.merged && last.tile.value === t.value) {
        last.merged = true
        last.partner = t
      } else {
        slots.push({ tile: t, merged: false, partner: null })
      }
    }

    slots.forEach((slot, k) => {
      const [r, c] = line[k]
      const src = slot.tile
      if (src.r !== r || src.c !== c) moved = true

      if (slot.merged) {
        moved = true
        const value = src.value * 2
        gained += value
        // 两个来源方块滑到同一格后消失
        ghosts.push({ id: `${src.id}-g`, value: src.value, r, c })
        ghosts.push({ id: `${slot.partner.id}-g`, value: slot.partner.value, r, c })
        const tile = { ...makeTile(value, r, c), mergedFrom: [src.id, slot.partner.id] }
        merged.push(tile)
        merges.push({ r, c, value })
      } else {
        survivors.push({ ...src, r, c })
      }
    })
  }

  if (!moved) {
    return { moved: false, gained: 0, survivors: tiles, merged: [], ghosts: [], merges: [] }
  }

  return { moved: true, gained, survivors, merged, ghosts, merges }
}
