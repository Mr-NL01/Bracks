import { pieceFromSides, pieceSides, SIDES, type Piece } from '../engine/pieces'
import type { SolutionGrid } from '../engine/level'
import type { Puzzle, SolveOptions, SolveResult } from './types'

/**
 * Reference solver, used in tests to cross-check the main solver: walks the route cell by cell from the entrance with
 * depth-first search and counts solutions, stopping at `limit` (default 2,
 * enough to know "not unique").
 *
 * Pruning: row/column counts, given pieces, and after every step a flood fill
 * from the head of the route that checks the exit, every unvisited given and
 * every unfinished row/column can still be reached.
 */

// Sides as bit indexes 0..3 in N, E, S, W order.
const DR = [-1, 0, 1, 0]
const DC = [0, 1, 0, -1]
const SIDE_INDEX = { N: 0, E: 1, S: 2, W: 3 } as const

export function countSolutionsByPath(p: Puzzle, opts: SolveOptions = {}): SolveResult {
  const limit = opts.limit ?? 2
  const maxNodes = opts.maxNodes ?? Infinity
  const { w, h, rows, cols } = p
  const n = w * h

  const givenMask = new Uint8Array(n) // bit per side, 0 = no given
  for (const g of p.givens) {
    const [a, b] = pieceSides(g.p)
    givenMask[g.r * w + g.c] = (1 << SIDE_INDEX[a]) | (1 << SIDE_INDEX[b])
  }
  let givensLeft = p.givens.length

  const total = rows.reduce((s, x) => s + x, 0)
  if (total !== cols.reduce((s, x) => s + x, 0)) return { count: 0, solutions: [], nodes: 0, aborted: false }

  const visited = new Uint8Array(n)
  const inSideOf = new Int8Array(n)
  const outSideOf = new Int8Array(n)
  const rowCnt = new Int32Array(h)
  const colCnt = new Int32Array(w)
  let length = 0

  const exitCell = p.exit.r * w + p.exit.c
  const exitSide = SIDE_INDEX[p.exit.side]

  // Flood-fill scratch space.
  const seen = new Int32Array(n)
  let stamp = 0
  const queue = new Int32Array(n)
  const rowReach = new Int32Array(h)
  const colReach = new Int32Array(w)

  const solutions: SolutionGrid[] = []
  let nodes = 0
  let aborted = false

  const allowed = (cell: number) => {
    const r = (cell / w) | 0
    const c = cell - r * w
    return visited[cell] === 0 && rowCnt[r]! < rows[r]! && colCnt[c]! < cols[c]!
  }

  /** Can the rest of the route still be completed from `head`? */
  function feasible(head: number): boolean {
    if (head === exitCell) return length === total && givensLeft === 0
    stamp++
    rowReach.fill(0)
    colReach.fill(0)
    let qh = 0
    let qt = 0
    let reachedExit = false
    let givensReached = 0
    let reachable = 0
    const hr = (head / w) | 0
    const hc = head - hr * w
    for (let s = 0; s < 4; s++) {
      const r = hr + DR[s]!
      const c = hc + DC[s]!
      if (r < 0 || r >= h || c < 0 || c >= w) continue
      const cell = r * w + c
      if (seen[cell] !== stamp && allowed(cell)) {
        seen[cell] = stamp
        queue[qt++] = cell
      }
    }
    while (qh < qt) {
      const cell = queue[qh++]!
      const r = (cell / w) | 0
      const c = cell - r * w
      reachable++
      rowReach[r]!++
      colReach[c]!++
      if (cell === exitCell) reachedExit = true
      if (givenMask[cell]) givensReached++
      for (let s = 0; s < 4; s++) {
        const nr = r + DR[s]!
        const nc = c + DC[s]!
        if (nr < 0 || nr >= h || nc < 0 || nc >= w) continue
        const next = nr * w + nc
        if (seen[next] !== stamp && allowed(next)) {
          seen[next] = stamp
          queue[qt++] = next
        }
      }
    }
    if (!reachedExit) return false
    if (givensReached < givensLeft) return false
    if (reachable < total - length) return false
    for (let r = 0; r < h; r++) if (rows[r]! - rowCnt[r]! > rowReach[r]!) return false
    for (let c = 0; c < w; c++) if (cols[c]! - colCnt[c]! > colReach[c]!) return false
    return true
  }

  function record() {
    const grid: SolutionGrid = Array.from({ length: h }, () => Array<Piece | null>(w).fill(null))
    for (let cell = 0; cell < n; cell++) {
      if (!visited[cell]) continue
      const r = (cell / w) | 0
      grid[r]![cell - r * w] = pieceFromSides(SIDES[inSideOf[cell]!]!, SIDES[outSideOf[cell]!]!)
    }
    solutions.push(grid)
  }

  /** Visit `cell`, entered through side `inSide`, and search onwards. */
  function enter(cell: number, inSide: number): void {
    if (solutions.length >= limit || aborted) return
    if (++nodes > maxNodes) {
      aborted = true
      return
    }
    const r = (cell / w) | 0
    const c = cell - r * w
    visited[cell] = 1
    rowCnt[r]!++
    colCnt[c]!++
    length++
    const given = givenMask[cell]!
    if (given) givensLeft--
    inSideOf[cell] = inSide

    if (feasible(cell)) {
      for (let dir = 0; dir < 4; dir++) {
        if (dir === inSide) continue
        if (given && !(given & (1 << dir))) continue
        outSideOf[cell] = dir
        if (cell === exitCell) {
          // The route must end here, through the exit side.
          if (dir === exitSide && length === total && givensLeft === 0) {
            let ok = true
            for (let i = 0; i < h && ok; i++) if (rowCnt[i] !== rows[i]) ok = false
            for (let i = 0; i < w && ok; i++) if (colCnt[i] !== cols[i]) ok = false
            if (ok) record()
          }
          continue
        }
        const nr = r + DR[dir]!
        const nc = c + DC[dir]!
        if (nr < 0 || nr >= h || nc < 0 || nc >= w) continue
        const next = nr * w + nc
        if (!allowed(next)) continue
        const nextIn = (dir + 2) & 3
        const nextGiven = givenMask[next]!
        if (nextGiven && !(nextGiven & (1 << nextIn))) continue
        enter(next, nextIn)
        if (solutions.length >= limit || aborted) break
      }
    }

    visited[cell] = 0
    rowCnt[r]!--
    colCnt[c]!--
    length--
    if (given) givensLeft++
  }

  const start = p.entry.r * w + p.entry.c
  const startIn = SIDE_INDEX[p.entry.side]
  const startGiven = givenMask[start]!
  const valid =
    rows[p.entry.r]! > 0 && cols[p.entry.c]! > 0 && (!startGiven || (startGiven & (1 << startIn)) !== 0)
  if (valid) enter(start, startIn)

  return { count: solutions.length, solutions, nodes, aborted }
}
