import { LOOK_AHEAD_STEPS, NO_EASY_MOVE_BONUS, TECHNIQUE_WEIGHTS } from '../data/config'
import {
  CellMark,
  EdgeState,
  cloneBoard,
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
import { DELTA, OPPOSITE, SIDES, type Side } from '../engine/pieces'
import { TECHNIQUES, conflictText, explain, type LineRef, type TechniqueId, type Tier } from './techniques'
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
  /** The grid line just before this row or column, for T10. */
  cut?: LineRef
  /** The cell the reasoning is about, if any. */
  focus?: CellRef
  changes: Change[]
}

/** The board can't be completed any more, and why. */
export interface Conflict {
  conflict: string
}

export type Outcome = Deduction | Conflict | null

export const isConflict = (o: Outcome): o is Conflict => o !== null && 'conflict' in o

/** Lines (rows 0..h-1, then columns) and cells to look at; the look-ahead only checks what it touched. */
interface Scope {
  lines: Iterable<number>
  cells: Iterable<number>
}

const range = (n: number) => Array.from({ length: n }, (_, i) => i)
const lineRef = (p: Puzzle, i: number): LineRef => (i < p.h ? { kind: 'row', index: i } : { kind: 'column', index: i - p.h })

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

function lineRules(p: Puzzle, b: Board, scope: Scope, technique: 'zeroLine' | 'lineFull' | 'lineNeedsAll'): Outcome {
  for (const i of scope.lines) {
    const line = lineRef(p, i)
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
    if (needed < 0) return { conflict: conflictText.tooMany(line) }
    if (needed > open.length) return { conflict: conflictText.tooFew(line) }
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
function cellRules(p: Puzzle, b: Board, scope: Scope, technique: 'forced' | 'border' | 'deadEnd' | 'cornerCell'): Outcome {
  for (const cell of scope.cells) {
    const r = Math.floor(cell / p.w)
    const c = cell % p.w
    if (isX(b, r, c)) continue
    const { track, open, onlyBorder } = sidesOf(b, r, c)
    if (track > 2) return { conflict: conflictText.branch(r, c) }
    if (track === 2) continue
    const focus = { r, c }
    if (!hasTrack(b, r, c)) {
      if (technique === 'deadEnd' && open.length < 2) {
        return { technique, focus, text: explain.deadEnd(open.length), changes: [{ kind: 'x', r, c }] }
      }
      continue
    }
    if (track + open.length < 2) return { conflict: conflictText.stuck(r, c) }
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
  return null
}

/** T5 and T6 for one cell: the step if its track can go only one way. */
export function onlyWay(p: Puzzle, b: Board, { r, c }: CellRef): Deduction | null {
  const scope: Scope = { lines: [], cells: [r * p.w + c] }
  const found = cellRules(p, b, scope, 'forced') ?? cellRules(p, b, scope, 'border')
  return isConflict(found) ? null : found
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
      if (allowed.length === 0) return { conflict: conflictText.loop() }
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
 * What the player can fill in once the track can't use `side` of a cell: that cell
 * or its neighbour becomes a dead end, or has just two ways left. Often nothing yet.
 */
function closeSide(b: Board, r: number, c: number, side: Side): Change[] {
  const ends = [
    { r, c, side },
    { r: r + DELTA[side].dr, c: c + DELTA[side].dc, side: OPPOSITE[side] },
  ]
  const changes: Change[] = []
  for (const end of ends) {
    const { track, open } = sidesOf(b, end.r, end.c)
    const left = open.filter((s) => s !== end.side)
    if (!hasTrack(b, end.r, end.c)) {
      if (left.length < 2) changes.push({ kind: 'x', r: end.r, c: end.c })
    } else if (track < 2 && track + left.length === 2) {
      changes.push(...left.map((s): Change => ({ kind: 'edge', r: end.r, c: end.c, side: s })))
    }
  }
  return changes
}

/** T10: every cut through the grid is crossed an odd or even number of times. */
function parityRule(p: Puzzle, b: Board): Outcome {
  for (const kind of ['row', 'column'] as const) {
    const isRow = kind === 'row'
    const side: Side = isRow ? 'N' : 'W'
    for (let index = 1; index < (isRow ? p.h : p.w); index++) {
      const before = (port: CellRef) => (isRow ? port.r : port.c) < index
      const odd = before(p.entry) !== before(p.exit)
      let crossings = 0
      const open: CellRef[] = []
      for (let k = 0; k < (isRow ? p.w : p.h); k++) {
        const r = isRow ? index : k
        const c = isRow ? k : index
        if (getEdge(b, r, c, side) === EdgeState.Track) crossings++
        else if (
          sideState(b, r, c, side) === 'open' &&
          sideState(b, r + DELTA[side].dr, c + DELTA[side].dc, OPPOSITE[side]) === 'open'
        ) {
          open.push({ r, c })
        }
      }
      const mustCross = (crossings % 2 === 1) !== odd
      if (open.length === 0 && mustCross) return { conflict: conflictText.crossings() }
      if (open.length !== 1) continue
      const at = open[0]!
      const changes: Change[] = mustCross ? [{ kind: 'edge', ...at, side }] : closeSide(b, at.r, at.c, side)
      if (changes.length === 0) continue
      const cut = { kind, index }
      return { technique: 'parity', cut, focus: at, text: explain.parity(cut, odd, crossings, mustCross), changes }
    }
  }
  return null
}

/** T11: a way through a cell that needs more new track than a line has left is impossible. */
function budgetRule(p: Puzzle, b: Board): Outcome {
  const needs = [...p.rows, ...p.cols]
  for (let r = 0; r < p.h; r++) {
    for (let c = 0; c < p.w; c++) {
      if (!hasTrack(b, r, c)) continue
      needs[r]!--
      needs[p.h + c]!--
    }
  }
  for (let r = 0; r < p.h; r++) {
    for (let c = 0; c < p.w; c++) {
      if (isX(b, r, c)) continue
      const fixed = trackSides(b, r, c)
      if (fixed.length >= 2) continue
      const { open } = sidesOf(b, r, c)
      const isNew = !hasTrack(b, r, c)
      const ways =
        fixed.length === 1 ? open.map((s) => [s]) : open.flatMap((s, i) => open.slice(i + 1).map((t) => [s, t]))
      let broken = -1
      const fits = ways.filter((way) => {
        const used = new Map<number, number>()
        const use = (y: number, x: number) => {
          for (const line of [y, p.h + x]) used.set(line, (used.get(line) ?? 0) + 1)
        }
        if (isNew) use(r, c)
        for (const s of way) {
          const y = r + DELTA[s].dr
          const x = c + DELTA[s].dc
          if (!hasTrack(b, y, x)) use(y, x)
        }
        for (const [line, n] of used) {
          if (n > needs[line]!) {
            broken = line
            return false
          }
        }
        return true
      })
      if (broken < 0) continue
      const line = lineRef(p, broken)
      const needed = needs[broken]!
      const focus = { r, c }
      if (fits.length === 0) {
        if (!isNew) return { conflict: conflictText.stuck(r, c) }
        const text = explain.lineBudgetEmpty(line, needed)
        return { technique: 'lineBudget', line, focus, text, changes: [{ kind: 'x', r, c }] }
      }
      if (isNew) continue
      const sure = open.filter((s) => fits.every((way) => way.includes(s)))
      if (sure.length === 0) continue
      return {
        technique: 'lineBudget',
        line,
        focus,
        text: explain.lineBudget(line, needed, sure),
        changes: sure.map((side) => ({ kind: 'edge', r, c, side })),
      }
    }
  }
  return null
}

/** The easy (line and cell) techniques only. `fullLines`: also cross off the rest of a line that is full. */
function easyRules(p: Puzzle, b: Board, scope: Scope, maxTier: Tier, fullLines = true): Outcome {
  return (
    (fullLines ? lineRules(p, b, scope, 'zeroLine') : null) ??
    (fullLines ? lineRules(p, b, scope, 'lineFull') : null) ??
    lineRules(p, b, scope, 'lineNeedsAll') ??
    cellRules(p, b, scope, 'forced') ??
    cellRules(p, b, scope, 'border') ??
    cellRules(p, b, scope, 'deadEnd') ??
    (maxTier >= 2 ? cellRules(p, b, scope, 'cornerCell') : null)
  )
}

/** Tries an idea and follows the easy steps. Returns the clash and how many steps it took, if any. */
function follow(p: Puzzle, b: Board, idea: Change, maxSteps: number): { steps: number; conflict: string } | null {
  const trial = cloneBoard(b)
  const lines = new Set<number>()
  const cells = new Set<number>()
  const touch = (r: number, c: number) => {
    lines.add(r).add(p.h + c)
    cells.add(r * p.w + c)
    for (const s of SIDES) {
      const y = r + DELTA[s].dr
      const x = c + DELTA[s].dc
      if (inBounds(b, y, x)) cells.add(y * p.w + x)
    }
  }
  const apply = (changes: Change[]) => {
    applyChanges(trial, changes)
    for (const ch of changes) {
      touch(ch.r, ch.c)
      if (ch.kind === 'edge') touch(ch.r + DELTA[ch.side].dr, ch.c + DELTA[ch.side].dc)
    }
  }
  apply([idea])
  for (let steps = 0; ; steps++) {
    const next = easyRules(p, trial, { lines, cells }, 2)
    if (!next) return null
    if (isConflict(next)) return { steps, conflict: next.conflict }
    if (steps >= maxSteps) return null
    apply(next.changes)
  }
}

/** T12: an idea that soon breaks something is wrong, so the opposite is true. Shortest reasoning wins. */
function lookAheadRule(p: Puzzle, b: Board): Outcome {
  let best: Deduction | null = null
  let limit = LOOK_AHEAD_STEPS // only reasoning at most this long is still interesting
  const attempt = (r: number, c: number, idea: 'track' | 'x' | Side, changes: Change[]) => {
    if (limit < 0 || changes.length === 0) return
    const trial: Change = idea === 'track' || idea === 'x' ? { kind: idea, r, c } : { kind: 'edge', r, c, side: idea }
    const res = follow(p, b, trial, limit)
    if (!res) return
    limit = res.steps - 1
    best = { technique: 'lookAhead', focus: { r, c }, text: explain.lookAhead(idea, res.steps, res.conflict), changes }
  }
  for (let r = 0; r < p.h && limit >= 0; r++) {
    for (let c = 0; c < p.w && limit >= 0; c++) {
      if (isX(b, r, c)) continue
      if (!hasTrack(b, r, c)) {
        attempt(r, c, 'track', [{ kind: 'x', r, c }])
        attempt(r, c, 'x', [{ kind: 'track', r, c }])
        continue
      }
      const { track, open } = sidesOf(b, r, c)
      if (track < 2) for (const side of open) attempt(r, c, side, closeSide(b, r, c, side))
    }
  }
  return best
}

/**
 * The easiest next deduction on this board. Null when no technique up to `maxTier`
 * applies; a Conflict when the board can't be completed. Without `fullLines` it skips
 * the rows and columns that only need crossing off.
 */
export function nextDeduction(p: Puzzle, b: Board, maxTier: Tier = 4, fullLines = true): Outcome {
  const all: Scope = { lines: range(p.h + p.w), cells: range(p.h * p.w) }
  const attempts: (() => Outcome)[] = [() => easyRules(p, b, all, maxTier, fullLines)]
  if (maxTier >= 2) attempts.push(() => joinRules(p, b))
  if (maxTier >= 3) attempts.push(() => parityRule(p, b), () => budgetRule(p, b))
  if (maxTier >= 4) attempts.push(() => lookAheadRule(p, b))
  for (const attempt of attempts) {
    const found = attempt()
    if (found) return found
  }
  return null
}

/** Carries out a deduction on the board (in place). */
export function applyDeduction(b: Board, d: Deduction): void {
  applyChanges(b, d.changes)
}

function applyChanges(b: Board, changes: Change[]): void {
  for (const ch of changes) {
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

export function solveByRules(p: Puzzle, maxTier: Tier = 4): RuleSolveResult {
  const board = startBoard(p)
  const steps: Deduction[] = []
  for (;;) {
    const d = nextDeduction(p, board, maxTier)
    if (!d) break
    if (isConflict(d)) return { solved: false, impossible: true, steps, board, difficulty: null }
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
