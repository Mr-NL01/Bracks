import { pieceFromSides, pieceSides, SIDES, type Piece } from '../engine/pieces'
import type { SolutionGrid } from '../engine/level'
import type { Puzzle, SolveOptions, SolveResult } from './types'

export type { Puzzle, SolveOptions, SolveResult } from './types'

/**
 * Exact solver (SPEC §7.3, with the "rule solver first" plan built in).
 *
 * Works on the edge model (SPEC §4.1). At every step it first applies simple logic
 * until nothing changes (line full / needs all, dead ends, forced continuations,
 * no loops, no early finish, connectivity), and only then guesses one edge
 * (track or not) and searches both options. It counts solutions and stops at
 * `limit` (default 2, enough to know "not unique").
 */

const UNKNOWN = 0
const TRACK = 1
const BLOCKED = 2

const CELL_UNKNOWN = 0
const CELL_TRACK = 1
const CELL_EMPTY = 2

// Sides in N, E, S, W order.
const SIDE_INDEX = { N: 0, E: 1, S: 2, W: 3 } as const

interface Geometry {
  w: number
  h: number
  n: number
  edgeCount: number
  /** cellEdges[cell * 4 + side] = edge id */
  cellEdges: Int32Array
  /** edgeCells[edge * 2 + i] = cell id, or OUTSIDE */
  edgeCells: Int32Array
}

const OUTSIDE = -1

function buildGeometry(w: number, h: number): Geometry {
  const n = w * h
  const vertical = h * (w + 1)
  const edgeCount = vertical + (h + 1) * w
  const cellEdges = new Int32Array(n * 4)
  const edgeCells = new Int32Array(edgeCount * 2).fill(OUTSIDE)
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const cell = r * w + c
      const ids = [vertical + r * w + c, r * (w + 1) + c + 1, vertical + (r + 1) * w + c, r * (w + 1) + c]
      for (let s = 0; s < 4; s++) {
        const e = ids[s]!
        cellEdges[cell * 4 + s] = e
        if (edgeCells[e * 2] === OUTSIDE) edgeCells[e * 2] = cell
        else edgeCells[e * 2 + 1] = cell
      }
    }
  }
  return { w, h, n, edgeCount, cellEdges, edgeCells }
}

interface State {
  edges: Uint8Array
  cells: Uint8Array
}

/** Builds the deduction machinery for one puzzle. Null if the clues are inconsistent. */
function makeSolver(p: Puzzle) {
  const { w, h, rows, cols } = p
  const g = buildGeometry(w, h)
  const { n, cellEdges, edgeCells, edgeCount } = g
  const total = rows.reduce((s, x) => s + x, 0)
  if (total !== cols.reduce((s, x) => s + x, 0)) return null

  const entryCell = p.entry.r * w + p.entry.c
  const exitCell = p.exit.r * w + p.exit.c
  const entryEdge = cellEdges[entryCell * 4 + SIDE_INDEX[p.entry.side]]!
  const exitEdge = cellEdges[exitCell * 4 + SIDE_INDEX[p.exit.side]]!

  // Union-find scratch: cells 0..n-1, plus ENTRY = n and EXIT = n + 1.
  const ENTRY = n
  const EXIT = n + 1
  const parent = new Int32Array(n + 2)
  const size = new Int32Array(n + 2)
  const find = (x: number): number => {
    while (parent[x] !== x) {
      parent[x] = parent[parent[x]!]!
      x = parent[x]!
    }
    return x
  }
  const flood = new Uint8Array(n)
  const stack = new Int32Array(n)

  let contradiction = false
  let changed = false

  function setEdge(s: State, e: number, v: number) {
    const cur = s.edges[e]!
    if (cur === v) return
    if (cur !== UNKNOWN) {
      contradiction = true
      return
    }
    s.edges[e] = v
    changed = true
  }

  function setCell(s: State, cell: number, v: number) {
    const cur = s.cells[cell]!
    if (cur === v) return
    if (cur !== CELL_UNKNOWN) {
      contradiction = true
      return
    }
    s.cells[cell] = v
    changed = true
  }

  /** The other end of an edge from `cell`, as a union-find node. */
  function otherNode(e: number, cell: number): number {
    const a = edgeCells[e * 2]!
    const b = edgeCells[e * 2 + 1]!
    const other = a === cell ? b : a
    if (other !== OUTSIDE) return other
    return e === entryEdge ? ENTRY : EXIT
  }

  function cellRules(s: State) {
    for (let cell = 0; cell < n && !contradiction; cell++) {
      let t = 0
      let u = 0
      for (let k = 0; k < 4; k++) {
        const v = s.edges[cellEdges[cell * 4 + k]!]!
        if (v === TRACK) t++
        else if (v === UNKNOWN) u++
      }
      if (t > 2) {
        contradiction = true
        return
      }
      if (t > 0) setCell(s, cell, CELL_TRACK)
      if (t + u < 2) setCell(s, cell, CELL_EMPTY) // dead end: fewer than 2 possible exits
      const now = s.cells[cell]!
      if (now === CELL_EMPTY || t === 2) {
        if (now === CELL_EMPTY && t > 0) contradiction = true
        for (let k = 0; k < 4; k++) {
          const e = cellEdges[cell * 4 + k]!
          if (s.edges[e] === UNKNOWN) setEdge(s, e, BLOCKED)
        }
      } else if (now === CELL_TRACK && t + u === 2) {
        // forced: exactly two possible exits, use both
        for (let k = 0; k < 4; k++) {
          const e = cellEdges[cell * 4 + k]!
          if (s.edges[e] === UNKNOWN) setEdge(s, e, TRACK)
        }
      }
    }
  }

  function lineRules(s: State) {
    for (let line = 0; line < h + w && !contradiction; line++) {
      const isRow = line < h
      const idx = isRow ? line : line - h
      const clue = isRow ? rows[idx]! : cols[idx]!
      const len = isRow ? w : h
      let kt = 0
      let ku = 0
      for (let i = 0; i < len; i++) {
        const cell = isRow ? idx * w + i : i * w + idx
        const v = s.cells[cell]
        if (v === CELL_TRACK) kt++
        else if (v === CELL_UNKNOWN) ku++
      }
      if (kt > clue || kt + ku < clue) {
        contradiction = true
        return
      }
      if (ku === 0) continue
      const fill = kt === clue ? CELL_EMPTY : kt + ku === clue ? CELL_TRACK : -1
      if (fill < 0) continue
      for (let i = 0; i < len; i++) {
        const cell = isRow ? idx * w + i : i * w + idx
        if (s.cells[cell] === CELL_UNKNOWN) setCell(s, cell, fill)
      }
    }
  }

  /** No loops, no early finish (T8, T9), and connectivity. */
  function globalRules(s: State) {
    for (let i = 0; i < n + 2; i++) {
      parent[i] = i
      size[i] = i < n ? 1 : 0
    }
    for (let e = 0; e < edgeCount; e++) {
      if (s.edges[e] !== TRACK) continue
      const a = edgeCells[e * 2]!
      const b = edgeCells[e * 2 + 1]!
      const na = a === OUTSIDE ? (e === entryEdge ? ENTRY : EXIT) : a
      const nb = b === OUTSIDE ? (e === entryEdge ? ENTRY : EXIT) : b
      const ra = find(na)
      const rb = find(nb)
      if (ra === rb) {
        contradiction = true // a loop
        return
      }
      parent[ra] = rb
      size[rb]! += size[ra]!
    }
    const rEntry = find(ENTRY)
    const rExit = find(EXIT)
    if (rEntry === rExit && size[rEntry] !== total) {
      contradiction = true // finished too early
      return
    }
    // Unknown edges that would close a loop or finish too early are blocked.
    for (let e = 0; e < edgeCount; e++) {
      if (s.edges[e] !== UNKNOWN) continue
      const a = edgeCells[e * 2]!
      const b = edgeCells[e * 2 + 1]!
      if (a === OUTSIDE || b === OUTSIDE) continue
      const ra = find(a)
      const rb = find(b)
      if (ra === rb) setEdge(s, e, BLOCKED)
      else if (((ra === rEntry && rb === rExit) || (ra === rExit && rb === rEntry)) && size[ra]! + size[rb]! !== total) {
        setEdge(s, e, BLOCKED)
      }
    }
    if (contradiction) return
    // Connectivity: every track cell and the exit must be reachable from the entrance.
    flood.fill(0)
    let sp = 0
    stack[sp++] = entryCell
    flood[entryCell] = 1
    while (sp > 0) {
      const cell = stack[--sp]!
      for (let k = 0; k < 4; k++) {
        const e = cellEdges[cell * 4 + k]!
        if (s.edges[e] === BLOCKED) continue
        const next = otherNode(e, cell)
        if (next >= n || flood[next] || s.cells[next] === CELL_EMPTY) continue
        flood[next] = 1
        stack[sp++] = next
      }
    }
    for (let cell = 0; cell < n; cell++) {
      if (flood[cell]) continue
      if (s.cells[cell] === CELL_TRACK) {
        contradiction = true
        return
      }
      if (s.cells[cell] === CELL_UNKNOWN) setCell(s, cell, CELL_EMPTY)
    }
  }

  /**
   * Parity (T10): a cut between two rows (or columns) is crossed an odd number of
   * times if the entrance and exit are on different sides of it, else an even number.
   */
  function parityRules(s: State) {
    for (let y = 1; y < h && !contradiction; y++) {
      const want = (p.entry.r < y ? 1 : 0) ^ (p.exit.r < y ? 1 : 0)
      let t = 0
      let u = 0
      let last = -1
      for (let c = 0; c < w; c++) {
        const e = cellEdges[(y * w + c) * 4]! // N side of the cell below the cut
        const v = s.edges[e]
        if (v === TRACK) t++
        else if (v === UNKNOWN) {
          u++
          last = e
        }
      }
      if (u === 0 && (t & 1) !== want) contradiction = true
      else if (u === 1) setEdge(s, last, (t & 1) === want ? BLOCKED : TRACK)
    }
    for (let x = 1; x < w && !contradiction; x++) {
      const want = (p.entry.c < x ? 1 : 0) ^ (p.exit.c < x ? 1 : 0)
      let t = 0
      let u = 0
      let last = -1
      for (let r = 0; r < h; r++) {
        const e = cellEdges[(r * w + x) * 4 + 3]! // W side of the cell right of the cut
        const v = s.edges[e]
        if (v === TRACK) t++
        else if (v === UNKNOWN) {
          u++
          last = e
        }
      }
      if (u === 0 && (t & 1) !== want) contradiction = true
      else if (u === 1) setEdge(s, last, (t & 1) === want ? BLOCKED : TRACK)
    }
  }

  function propagate(s: State): boolean {
    contradiction = false
    do {
      changed = false
      cellRules(s)
      if (contradiction) return false
      lineRules(s)
      if (contradiction) return false
      parityRules(s)
      if (contradiction) return false
      if (!changed) {
        globalRules(s)
        if (contradiction) return false
      }
    } while (changed)
    return true
  }

  function toGrid(s: State): SolutionGrid {
    const grid: SolutionGrid = Array.from({ length: h }, () => Array<Piece | null>(w).fill(null))
    for (let cell = 0; cell < n; cell++) {
      const sides: number[] = []
      for (let k = 0; k < 4; k++) if (s.edges[cellEdges[cell * 4 + k]!] === TRACK) sides.push(k)
      if (sides.length === 2) {
        const r = (cell / w) | 0
        grid[r]![cell - r * w] = pieceFromSides(SIDES[sides[0]!]!, SIDES[sides[1]!]!)
      }
    }
    return grid
  }

  /** Branch edge: an unknown edge at the end of a track fragment, fewest options first. */
  function chooseEdge(s: State): number {
    // Follow the route from the entrance to its current end and extend it there.
    let cell = entryCell
    let from = entryEdge
    for (let guard = 0; guard <= n; guard++) {
      let next = -1
      let unknown = -1
      for (let k = 0; k < 4; k++) {
        const e = cellEdges[cell * 4 + k]!
        if (e === from) continue
        const v = s.edges[e]
        if (v === TRACK) next = e
        else if (v === UNKNOWN && unknown < 0) unknown = e
      }
      if (next < 0) {
        if (unknown >= 0) return unknown
        break
      }
      const other = otherNode(next, cell)
      if (other >= n) break // reached the exit
      from = next
      cell = other
    }
    return chooseAnyEdge(s)
  }

  function chooseAnyEdge(s: State): number {
    let best = -1
    let bestScore = Infinity
    for (let cell = 0; cell < n; cell++) {
      let t = 0
      let u = 0
      let firstUnknown = -1
      for (let k = 0; k < 4; k++) {
        const e = cellEdges[cell * 4 + k]!
        const v = s.edges[e]
        if (v === TRACK) t++
        else if (v === UNKNOWN) {
          u++
          if (firstUnknown < 0) firstUnknown = e
        }
      }
      if (u === 0) continue
      // Prefer fragment ends (t = 1), then known track cells, then the rest.
      const score = (t === 1 ? 0 : s.cells[cell] === CELL_TRACK ? 10 : 20) + u
      if (score < bestScore) {
        bestScore = score
        best = firstUnknown
      }
    }
    return best
  }

  /**
   * Short look-ahead (T12): try each unknown edge both ways; an option that leads
   * straight to a contradiction is ruled out. Repeats until nothing changes.
   */
  function lookAhead(s: State): boolean {
    let progress = true
    while (progress) {
      progress = false
      for (let e = 0; e < edgeCount; e++) {
        if (s.edges[e] !== UNKNOWN) continue
        for (const v of [TRACK, BLOCKED]) {
          const trial: State = { edges: s.edges.slice(), cells: s.cells.slice() }
          trial.edges[e] = v
          if (!propagate(trial)) {
            s.edges[e] = v === TRACK ? BLOCKED : TRACK
            if (!propagate(s)) return false
            progress = true
            break
          }
        }
      }
    }
    return true
  }

  /** Starting state: border edges blocked except entrance and exit; givens laid. Null if givens clash. */
  function initialState(): State | null {
    const init: State = { edges: new Uint8Array(edgeCount), cells: new Uint8Array(n) }
    for (let e = 0; e < edgeCount; e++) {
      if (edgeCells[e * 2 + 1] === OUTSIDE) init.edges[e] = BLOCKED
    }
    init.edges[entryEdge] = TRACK
    init.edges[exitEdge] = TRACK
    let clash = entryEdge === exitEdge
    for (const giv of p.givens) {
      const cell = giv.r * w + giv.c
      const [a, b] = pieceSides(giv.p)
      for (let k = 0; k < 4; k++) {
        const side = SIDES[k]!
        const e = cellEdges[cell * 4 + k]!
        const want = side === a || side === b ? TRACK : BLOCKED
        if (init.edges[e] !== UNKNOWN && init.edges[e] !== want) clash = true
        init.edges[e] = want
      }
    }
    return clash ? null : init
  }

  /** True when entrance and exit are joined (valid after a successful propagate). */
  const joined = () => find(ENTRY) === find(EXIT)

  return { n, w, initialState, propagate, lookAhead, chooseEdge, toGrid, joined }
}

/** Counts solutions by logic plus search, stopping at `limit` (default 2). */
export function countSolutions(p: Puzzle, opts: SolveOptions = {}): SolveResult {
  const limit = opts.limit ?? 2
  const maxNodes = opts.maxNodes ?? Infinity
  const probe = opts.probe ?? true
  const solver = makeSolver(p)
  const init = solver?.initialState()
  if (!solver || !init) return { count: 0, solutions: [], nodes: 0, aborted: false }

  const solutions: SolutionGrid[] = []
  let nodes = 0
  let aborted = false

  function search(s: State) {
    if (solutions.length >= limit || aborted) return
    if (++nodes > maxNodes) {
      aborted = true
      return
    }
    if (!solver!.propagate(s)) return
    if (probe && (!solver!.lookAhead(s) || !solver!.propagate(s))) return
    const e = solver!.chooseEdge(s)
    if (e < 0) {
      if (solver!.joined()) solutions.push(solver!.toGrid(s))
      return
    }
    for (const v of [TRACK, BLOCKED]) {
      const next: State = { edges: s.edges.slice(), cells: s.cells.slice() }
      next.edges[e] = v
      search(next)
      if (solutions.length >= limit || aborted) return
    }
  }

  search(init)
  return { count: solutions.length, solutions, nodes, aborted }
}

export interface DeduceResult {
  /** True if logic alone decided every edge (so the solution is unique). */
  solved: boolean
  /** True if the puzzle has no solution at all. */
  impossible: boolean
  /** Per cell: true if logic has fully decided it (its piece or that it is empty). */
  decided: boolean[][]
}

/**
 * Solves as far as logic goes, without guessing. With `probe` the short look-ahead
 * (T12) is used as well. When `solved` is true the level has exactly one solution.
 */
export function deduce(p: Puzzle, opts: { probe?: boolean } = {}): DeduceResult {
  const solver = makeSolver(p)
  const s = solver?.initialState()
  const undecided = () => Array.from({ length: p.h }, () => Array<boolean>(p.w).fill(false))
  if (!solver || !s) return { solved: false, impossible: true, decided: undecided() }
  if (!solver.propagate(s) || ((opts.probe ?? true) && (!solver.lookAhead(s) || !solver.propagate(s)))) {
    return { solved: false, impossible: true, decided: undecided() }
  }
  const decided = undecided()
  let all = true
  for (let r = 0; r < p.h; r++) {
    for (let c = 0; c < p.w; c++) {
      let known = true
      for (const side of SIDES) {
        const e = cellEdgeId(p.w, p.h, r, c, side)
        if (s.edges[e] === UNKNOWN) known = false
      }
      decided[r]![c] = known
      if (!known) all = false
    }
  }
  return { solved: all && solver.joined(), impossible: false, decided }
}

/** Edge id, same layout as buildGeometry and the engine board. */
function cellEdgeId(w: number, h: number, r: number, c: number, side: 'N' | 'E' | 'S' | 'W'): number {
  const vertical = h * (w + 1)
  switch (side) {
    case 'N':
      return vertical + r * w + c
    case 'S':
      return vertical + (r + 1) * w + c
    case 'W':
      return r * (w + 1) + c
    case 'E':
      return r * (w + 1) + c + 1
  }
}
