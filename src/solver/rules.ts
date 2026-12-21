import { NO_EASY_MOVE_BONUS, TECHNIQUE_WEIGHTS } from '../data/config'
import {
  CellMark,
  EdgeState,
  createBoard,
  getEdge,
  getMark,
  inBounds,
  placePiece,
  setEdge,
  setMark,
  trackSides,
  type Board,
} from '../engine/board'
import type { Difficulty } from '../engine/level'
import { DELTA, SIDES, type Side } from '../engine/pieces'
import { TECHNIQUES, explain, type LineRef, type TechniqueId, type Tier } from './techniques'
import type { Puzzle } from './types'

/**
 * Rule solver (SPEC §7.4): solves the way a person does, easiest technique first.
 *
 * It only looks at what the player can see (track, X and `?` tiles) and every
 * deduction places something visible, so the same code can power the Smart Hint
 * on any board the player has made.
 */

export interface CellRef {
  r: number
  c: number
}

export type Change =
  | ({ kind: 'x' } & CellRef)
  | ({ kind: 'track' } & CellRef) // a `?` tile: track, shape unknown
  | ({ kind: 'edge'; side: Side } & CellRef)

export interface Deduction {
  technique: TechniqueId
  text: string
  /** The row or column the reasoning is about, if any. */
  line?: LineRef
  /** The cell the reasoning is about, if any. */
  focus?: CellRef
  changes: Change[]
}

type Outcome = Deduction | 'contradiction' | null

/** Why a side of a cell can't be used, or that it can ('open') or already is ('track'). */
type SideState = 'track' | 'open' | 'border' | 'closed'

function hasTrack(b: Board, r: number, c: number): boolean {
  return getMark(b, r, c) === CellMark.Track || trackSides(b, r, c).length > 0
}

const isX = (b: Board, r: number, c: number) => getMark(b, r, c) === CellMark.X

function sideState(b: Board, r: number, c: number, side: Side): SideState {
  if (getEdge(b, r, c, side) === EdgeState.Track) return 'track'
  const nr = r + DELTA[side].dr
  const nc = c + DELTA[side].dc
  if (!inBounds(b, nr, nc)) return 'border'
  if (isX(b, nr, nc) || trackSides(b, nr, nc).length >= 2) return 'closed'
  return 'open'
}

function lineRules(p: Puzzle, b: Board, technique: 'zeroLine' | 'lineFull' | 'lineNeedsAll'): Outcome {
  for (let i = 0; i < p.h + p.w; i++) {
    const line: LineRef = i < p.h ? { kind: 'row', index: i } : { kind: 'column', index: i - p.h }
    const isRow = line.kind === 'row'
    const clue = isRow ? p.rows[line.index]! : p.cols[line.index]!
    const open: CellRef[] = []
    let track = 0
    for (let k = 0; k < (isRow ? p.w : p.h); k++) {
      const r = isRow ? line.index : k
      const c = isRow ? k : line.index
      if (hasTrack(b, r, c)) track++
      else if (!isX(b, r, c)) open.push({ r, c })
    }
    const needed = clue - track
    if (needed < 0 || needed > open.length) return 'contradiction'
    if (open.length === 0) continue
    if (technique === 'zeroLine' && clue === 0) {
      return { technique, line, text: explain.zeroLine(line), changes: open.map((x) => ({ kind: 'x', ...x })) }
    }
    if (technique === 'lineFull' && clue > 0 && needed === 0) {
      return { technique, line, text: explain.lineFull(line, clue), changes: open.map((x) => ({ kind: 'x', ...x })) }
    }
    if (technique === 'lineNeedsAll' && needed === open.length) {
      return {
        technique,
        line,
        text: explain.lineNeedsAll(line, needed),
        changes: open.map((x) => ({ kind: 'track', ...x })),
      }
    }
  }
  return null
}

function sidesOf(b: Board, r: number, c: number) {
  const states = SIDES.map((side) => ({ side, state: sideState(b, r, c, side) }))
  return {
    track: states.filter((s) => s.state === 'track').length,
    open: states.filter((s) => s.state === 'open').map((s) => s.side),
    /** Every unusable side is the edge of the board. */
    onlyBorder: states.every((s) => s.state !== 'closed') && states.some((s) => s.state === 'border'),
  }
}

/** T4–T7: reasoning about the sides of a single cell. */
function cellRules(p: Puzzle, b: Board, technique: 'forced' | 'border' | 'deadEnd' | 'cornerCell'): Outcome {
  for (let r = 0; r < p.h; r++) {
    for (let c = 0; c < p.w; c++) {
      if (isX(b, r, c)) continue
      const { track, open, onlyBorder } = sidesOf(b, r, c)
      if (track > 2) return 'contradiction'
      if (track === 2) continue
      const focus = { r, c }
      if (!hasTrack(b, r, c)) {
        if (technique === 'deadEnd' && open.length < 2) {
          return { technique, focus, text: explain.deadEnd(open.length), changes: [{ kind: 'x', r, c }] }
        }
        continue
      }
      if (track + open.length < 2) return 'contradiction'
      if (track + open.length > 2) continue
      if (track === 1 && technique === (onlyBorder ? 'border' : 'forced')) {
        const side = open[0]!
        return { technique, focus, text: explain[technique](side), changes: [{ kind: 'edge', r, c, side }] }
      }
      if (track === 0 && technique === 'cornerCell') {
        return {
          technique,
          focus,
          text: explain.cornerCell(open[0]!, open[1]!),
          changes: open.map((side) => ({ kind: 'edge', r, c, side })),
        }
      }
    }
  }
  return null
}

/** Groups connected track: per cell the id of its piece of track, plus sizes and the port groups. */
function trackGroups(p: Puzzle, b: Board) {
  const group = new Int32Array(p.w * p.h).fill(-1)
  const sizes: number[] = []
  for (let start = 0; start < group.length; start++) {
    const r0 = Math.floor(start / p.w)
    const c0 = start % p.w
    if (group[start] !== -1 || trackSides(b, r0, c0).length === 0) continue
    const id = sizes.length
    let size = 0
    const stack = [start]
    group[start] = id
    while (stack.length > 0) {
      const cell = stack.pop()!
      size++
      const r = Math.floor(cell / p.w)
      const c = cell % p.w
      for (const side of trackSides(b, r, c)) {
        const nr = r + DELTA[side].dr
        const nc = c + DELTA[side].dc
        if (!inBounds(b, nr, nc)) continue
        const next = nr * p.w + nc
        if (group[next] === -1) {
          group[next] = id
          stack.push(next)
        }
      }
    }
    sizes.push(size)
  }
  return {
    group,
    sizes,
    entry: group[p.entry.r * p.w + p.entry.c]!,
    exit: group[p.exit.r * p.w + p.exit.c]!,
  }
}

/** T8 and T9: a track end where one way would close a loop or finish too early. */
function joinRules(p: Puzzle, b: Board): Outcome {
  const { group, sizes, entry, exit } = trackGroups(p, b)
  const total = p.rows.reduce((sum, n) => sum + n, 0)
  let early: Deduction | null = null
  for (let r = 0; r < p.h; r++) {
    for (let c = 0; c < p.w; c++) {
      const { track, open } = sidesOf(b, r, c)
      if (track !== 1) continue
      const own = group[r * p.w + c]!
      const allowed: Side[] = []
      const loops: Side[] = []
      const finishes: Side[] = []
      for (const side of open) {
        const other = group[(r + DELTA[side].dr) * p.w + c + DELTA[side].dc]!
        const joinsPorts = (own === entry && other === exit) || (own === exit && other === entry)
        if (other === own) loops.push(side)
        else if (other !== -1 && joinsPorts && sizes[own]! + sizes[other]! !== total) finishes.push(side)
        else allowed.push(side)
      }
      if (loops.length + finishes.length === 0) continue
      if (allowed.length === 0) return 'contradiction'
      if (allowed.length > 1) continue
      const to = allowed[0]!
      const changes: Change[] = [{ kind: 'edge', r, c, side: to }]
      const text = explain.join(loops, finishes, to)
      // The harder of the two reasons names the step.
      if (finishes.length === 0) return { technique: 'noLoops', focus: { r, c }, text, changes }
      early ??= { technique: 'noEarlyFinish', focus: { r, c }, text, changes }
    }
  }
  return early
}

/**
 * The easiest next deduction on this board. Null when no technique up to `maxTier`
 * applies; 'contradiction' when the board can't be completed.
 */
export function nextDeduction(p: Puzzle, b: Board, maxTier: Tier = 2): Outcome {
  const attempts: (() => Outcome)[] = [
    () => lineRules(p, b, 'zeroLine'),
    () => lineRules(p, b, 'lineFull'),
    () => lineRules(p, b, 'lineNeedsAll'),
    () => cellRules(p, b, 'forced'),
    () => cellRules(p, b, 'border'),
    () => cellRules(p, b, 'deadEnd'),
  ]
  if (maxTier >= 2) attempts.push(() => cellRules(p, b, 'cornerCell'), () => joinRules(p, b))
  for (const attempt of attempts) {
    const found = attempt()
    if (found) return found
  }
  return null
}

/** Carries out a deduction on the board (in place). */
export function applyDeduction(b: Board, d: Deduction): void {
  for (const ch of d.changes) {
    if (ch.kind === 'x') setMark(b, ch.r, ch.c, CellMark.X)
    else if (ch.kind === 'track') setMark(b, ch.r, ch.c, CellMark.Track)
    else setEdge(b, ch.r, ch.c, ch.side, EdgeState.Track)
  }
}

/** The board a puzzle starts with: entrance, exit and given pieces. */
export function startBoard(p: Puzzle): Board {
  const b = createBoard(p.w, p.h)
  setEdge(b, p.entry.r, p.entry.c, p.entry.side, EdgeState.Track)
  setEdge(b, p.exit.r, p.exit.c, p.exit.side, EdgeState.Track)
  for (const g of p.givens) placePiece(b, g.r, g.c, g.p)
  return b
}

/** True when a cell is settled for the player: X or a full piece. */
export function isDecided(b: Board, r: number, c: number): boolean {
  return isX(b, r, c) || trackSides(b, r, c).length === 2
}

export interface RuleSolveResult {
  /** Every cell decided by the rules, so there is exactly one solution. */
  solved: boolean
  impossible: boolean
  steps: Deduction[]
  /** The board after the last step. */
  board: Board
  /** Only when solved: how hard the level is. */
  difficulty: Difficulty | null
}

export function solveByRules(p: Puzzle, maxTier: Tier = 2): RuleSolveResult {
  const board = startBoard(p)
  const steps: Deduction[] = []
  for (;;) {
    const d = nextDeduction(p, board, maxTier)
    if (d === 'contradiction') return { solved: false, impossible: true, steps, board, difficulty: null }
    if (!d) break
    applyDeduction(board, d)
    steps.push(d)
  }
  let solved = true
  for (let r = 0; r < p.h; r++) for (let c = 0; c < p.w; c++) if (!isDecided(board, r, c)) solved = false
  return { solved, impossible: false, steps, board, difficulty: solved ? grade(steps) : null }
}

/** Board after the first `count` steps, for stepping back and forth. */
export function boardAfter(p: Puzzle, steps: Deduction[], count: number): Board {
  const b = startBoard(p)
  for (const d of steps.slice(0, count)) applyDeduction(b, d)
  return b
}

/** Tier = hardest technique needed; score = weighted uses + bonus for having no easy move. */
export function grade(steps: Deduction[]): Difficulty {
  let tier = 1
  let score = 0
  const used = new Set<TechniqueId>()
  for (const { technique } of steps) {
    used.add(technique)
    score += TECHNIQUE_WEIGHTS[technique]
    const t = TECHNIQUES[technique].tier
    if (t > 1) score += NO_EASY_MOVE_BONUS
    tier = Math.max(tier, t)
  }
  const order = Object.keys(TECHNIQUES) as TechniqueId[]
  return { tier, score, techniques: order.filter((t) => used.has(t)) }
}
