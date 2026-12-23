import { cellView, type Board } from './board'
import type { Check } from './check'
import { clearX, connect, crossOut, hasTrack, sameTrack, type Cell } from './game'
import { DELTA, OPPOSITE, type Side } from './pieces'

/**
 * Turns a finger's path into a clean chain of neighbouring cells (SPEC §4.2).
 * Positions are in cell units: the middle of cell (r, c) is x = c + 0.5, y = r + 0.5.
 */

export interface SlideTuning {
  /** How far from the middle of the current cell before the slide enters the next one. 0.5 = its edge. */
  step: number
  /** Extra distance needed to turn a corner, so a wobbly swipe still gives a straight line. */
  turn: number
  /** Sliding back over the last step takes it away again. */
  back: boolean
}

export interface SlidePoint {
  x: number
  y: number
}

/**
 * What the slide does. From a cell with track it lays track; from an X it adds more X. From an
 * empty cell the first other cell without track decides: empty = add X, X = clear X ('undecided' until then).
 */
export type SlideKind = 'track' | 'x' | 'clear' | 'undecided'

/** One finger on the board. `board` is the result so far. */
export interface Slide {
  kind: SlideKind
  board: Board
  at: Cell
  dir: Side | null
  /** The situation before each step, to slide back. */
  steps: { kind: SlideKind; board: Board; at: Cell; dir: Side | null }[]
  /** The cell it started on. */
  readonly from: Cell
  /** True once it entered another cell, even if it came back. */
  moved: boolean
  finger: SlidePoint
  /** The finger ran ahead past something in the way; it has to come back to the last cell first. */
  lost: boolean
  /** The cell of the first wrong step. That step is not made. */
  mistake: Cell | null
  /** Ended by a mistake or because the level is solved: the finger does nothing any more. */
  over: boolean
  readonly check: Check | undefined
}

/** Finger positions are followed in small bits, so a fast swipe doesn't skip cells. */
const BIT = 0.2
/** Further away than this from the last cell, the slide waits for the finger to come back. */
const LOST_AT = 1.5
const FOUND_AT = 0.5

/** With `check`, every step is compared with the solution before it is made (SPEC §4.2). */
export function startSlide(board: Board, at: Cell, finger: SlidePoint, check?: Check): Slide {
  return {
    kind: hasTrack(board, at) ? 'track' : cellView(board, at.r, at.c).kind === 'x' ? 'x' : 'undecided',
    board,
    at,
    dir: null,
    steps: [],
    from: at,
    moved: false,
    finger,
    lost: false,
    mistake: null,
    over: false,
    check,
  }
}

export function moveSlide(s: Slide, to: SlidePoint, tuning: SlideTuning): void {
  const { x, y } = s.finger
  const bits = Math.max(1, Math.ceil(Math.hypot(to.x - x, to.y - y) / BIT))
  for (let i = 1; i <= bits && !s.over; i++) {
    follow(s, { x: x + ((to.x - x) * i) / bits, y: y + ((to.y - y) * i) / bits }, tuning)
  }
  s.finger = to
}

function follow(s: Slide, p: SlidePoint, tuning: SlideTuning): void {
  while (!s.over) {
    const dx = p.x - (s.at.c + 0.5)
    const dy = p.y - (s.at.r + 0.5)
    const far = Math.max(Math.abs(dx), Math.abs(dy))
    if (pickUp(s, p)) continue
    if (s.lost && far > FOUND_AT) return
    s.lost = false
    // The side the finger is furthest over goes first; if that way is closed, the other one may do.
    const ways = [
      { side: (dx > 0 ? 'E' : 'W') as Side, d: Math.abs(dx) },
      { side: (dy > 0 ? 'S' : 'N') as Side, d: Math.abs(dy) },
    ]
      .map(({ side, d }) => ({ side, over: d - tuning.step - (isTurn(s.dir, side) ? tuning.turn : 0) }))
      .filter(({ over }) => over > 0)
      .sort((a, b) => b.over - a.over)
    if (!ways.some(({ side }) => step(s, side, tuning))) {
      s.lost = far > LOST_AT
      return
    }
  }
}

/**
 * A track slide may start on any piece: as long as nothing is laid yet, the finger can cut
 * corners and picks the track up again wherever it touches it, such as at the loose end.
 */
function pickUp(s: Slide, p: SlidePoint): boolean {
  if (s.kind !== 'track' || !s.lost || s.steps.some(({ board }) => board !== s.board)) return false
  const cell = { r: Math.floor(p.y), c: Math.floor(p.x) }
  if (!sameTrack(s.board, s.at, cell)) return false
  s.at = cell
  s.dir = null
  s.steps = []
  s.lost = false
  return true
}

function isTurn(dir: Side | null, side: Side): boolean {
  return dir !== null && side !== dir && side !== OPPOSITE[dir]
}

function step(s: Slide, side: Side, tuning: SlideTuning): boolean {
  const next = { r: s.at.r + DELTA[side].dr, c: s.at.c + DELTA[side].dc }
  const last = s.steps.at(-1)
  if (tuning.back && last && last.at.r === next.r && last.at.c === next.c) {
    s.steps.pop()
    s.kind = last.kind
    s.board = last.board
    s.at = last.at
    s.dir = last.dir
    return true
  }
  if (next.r < 0 || next.r >= s.board.h || next.c < 0 || next.c >= s.board.w) return false
  const kind = s.kind === 'undecided' ? decide(s.board, next) : s.kind
  const board = apply(s, kind, side, next)
  if (!board) return false
  s.steps.push({ kind: s.kind, board: s.board, at: s.at, dir: s.dir })
  s.kind = kind
  s.board = board
  s.at = next
  s.dir = side
  s.moved = true
  s.over = s.mistake !== null || (s.kind === 'track' && s.check?.solved(board) === true)
  return true
}

function decide(b: Board, next: Cell): SlideKind {
  if (hasTrack(b, next)) return 'undecided'
  return cellView(b, next.r, next.c).kind === 'x' ? 'clear' : 'x'
}

/**
 * The board after entering `next`, or null if that is not possible. A wrong step is left out
 * and noted in `mistake`.
 */
function apply(s: Slide, kind: SlideKind, side: Side, next: Cell): Board | null {
  if (kind === 'track') {
    const board = connect(s.board, s.at, side)
    if (!board || board === s.board || s.check?.edge(s.at, side) !== false) return board
    s.mistake = next
    return s.board
  }
  if (kind === 'x') {
    let { board } = s
    for (const cell of [s.from, next]) {
      const crossed = crossOut(board, [cell])
      if (crossed !== board && s.check?.track(cell)) {
        s.mistake = cell
        return board
      }
      board = crossed
    }
    return board
  }
  if (kind === 'clear') return clearX(s.board, [next])
  return s.board
}
