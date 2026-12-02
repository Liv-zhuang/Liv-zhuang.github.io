// 数独纯逻辑：无 React 依赖，可单测。
// 题库做法：只存一份已验证的基准题（经典题面），运行时做"等价变换"
// （数字重映射 + 宫带内行列互换），保证每盘不同、但解一定正确。

// 经典题面与它的唯一解（Wikipedia 上的标准例子）
const BASE_PUZZLE = '53..7....6..195....98....6.8...6...34..8.3..17...2...6.6....28....419..5....8..79'
const BASE_SOLUTION = '534678912672195348198342567859761423426853791713924856961537284287419635345286179'

export const SIZE = 9
export const CELLS = 81

function shuffle(array, rand) {
  const out = array.slice()
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

function toGrid(str) {
  return str.split('').map((ch) => (ch === '.' ? 0 : Number(ch)))
}

// 生成一次等价变换：行带/行、列组/列、数字映射
function makeTransform(rand = Math.random) {
  const bandOrder = shuffle([0, 1, 2], rand)
  const rows = []
  for (const band of bandOrder) {
    for (const within of shuffle([0, 1, 2], rand)) rows.push(band * 3 + within)
  }

  const stackOrder = shuffle([0, 1, 2], rand)
  const cols = []
  for (const stack of stackOrder) {
    for (const within of shuffle([0, 1, 2], rand)) cols.push(stack * 3 + within)
  }

  const digitMap = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], rand)
  return { rows, cols, digitMap }
}

function applyTransform(grid, transform) {
  const out = new Array(CELLS).fill(0)
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      const source = grid[transform.rows[r] * SIZE + transform.cols[c]]
      out[r * SIZE + c] = source === 0 ? 0 : transform.digitMap[source - 1]
    }
  }
  return out
}

export function basePuzzle() {
  return toGrid(BASE_PUZZLE)
}

export function baseSolution() {
  return toGrid(BASE_SOLUTION)
}

// 返回 { puzzle: number[81]（0=空）, solution: number[81]（完整解） }
export function makePuzzle(rand = Math.random) {
  const transform = makeTransform(rand)
  const puzzle = applyTransform(toGrid(BASE_PUZZLE), transform)
  const solution = applyTransform(toGrid(BASE_SOLUTION), transform)
  return { puzzle, solution }
}

export function givensCount(puzzle) {
  return puzzle.filter((v) => v !== 0).length
}

// 找出所有"同行/同列/同宫有重复"的格子下标
export function findConflicts(grid) {
  const bad = new Set()
  const mark = (indexes) => {
    const seen = new Map()
    for (const i of indexes) {
      const value = grid[i]
      if (!value) continue
      if (!seen.has(value)) seen.set(value, [])
      seen.get(value).push(i)
    }
    for (const list of seen.values()) {
      if (list.length > 1) list.forEach((i) => bad.add(i))
    }
  }

  for (let r = 0; r < SIZE; r += 1) {
    mark(Array.from({ length: SIZE }, (_, c) => r * SIZE + c))
  }
  for (let c = 0; c < SIZE; c += 1) {
    mark(Array.from({ length: SIZE }, (_, r) => r * SIZE + c))
  }
  for (let br = 0; br < 3; br += 1) {
    for (let bc = 0; bc < 3; bc += 1) {
      const box = []
      for (let r = 0; r < 3; r += 1) {
        for (let c = 0; c < 3; c += 1) box.push((br * 3 + r) * SIZE + (bc * 3 + c))
      }
      mark(box)
    }
  }

  return bad
}

export function isComplete(grid) {
  return grid.every((v) => v !== 0) && findConflicts(grid).size === 0
}

// 回溯求解；limit 用来判断唯一解（找到 limit 个就停）
export function solve(grid, limit = 2) {
  const work = grid.slice()
  let count = 0
  let first = null

  const candidates = (index) => {
    const used = new Set()
    const r = Math.floor(index / SIZE)
    const c = index % SIZE
    for (let i = 0; i < SIZE; i += 1) {
      used.add(work[r * SIZE + i])
      used.add(work[i * SIZE + c])
    }
    const br = Math.floor(r / 3) * 3
    const bc = Math.floor(c / 3) * 3
    for (let rr = 0; rr < 3; rr += 1) {
      for (let cc = 0; cc < 3; cc += 1) used.add(work[(br + rr) * SIZE + bc + cc])
    }
    const out = []
    for (let v = 1; v <= 9; v += 1) if (!used.has(v)) out.push(v)
    return out
  }

  const step = () => {
    if (count >= limit) return
    let target = -1
    let bestCount = 10
    let bestList = null
    for (let i = 0; i < CELLS; i += 1) {
      if (work[i] !== 0) continue
      const list = candidates(i)
      if (list.length === 0) return
      if (list.length < bestCount) {
        bestCount = list.length
        target = i
        bestList = list
        if (bestCount === 1) break
      }
    }
    if (target === -1) {
      count += 1
      if (!first) first = work.slice()
      return
    }
    for (const value of bestList) {
      work[target] = value
      step()
      work[target] = 0
      if (count >= limit) return
    }
  }

  step()
  return { count, solution: first }
}
