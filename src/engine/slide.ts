import { cellView, inBounds, trackSides, type Board } from './board'
import type { Check } from './check'
import { clearX, connect, crossOut, hasTrack, markTrack, sameTrack, type Cell, type Mistake } from './game'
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
}

export interface SlidePoint {
  x: number
  y: number
}

/**
 * What the slide does. From a cell with track it lays track; from an X it clears X, that one too. From an
 * empty cell the first other cell without track decides: empty = add X, X = clear X ('undecided' until then).
 */
export type SlideKind = 'track' | 'x' | 'clear' | 'undecided'

/** One finger on the board. `board` is the result so far. */
export interface Slide {
  kind: SlideKind
  board: Board
  at: Cell
  dir: Side | null
  /** The cells it came through. Going back over them takes nothing away. */
  steps: { at: Cell; dir: Side | null }[]
  /** The board before this slide. */
  readonly start: Board
  /** Track that can't be changed. */
  readonly fixed: Board
  /** The cell it started on. */
  readonly from: Cell
  /** True once it entered another cell, even if it came back. */
  moved: boolean
  finger: SlidePoint
  /** The finger ran ahead past something in the way; it has to come back to the last cell first. */
  lost: boolean
  /** The finger is on the complete piece on this side, but not far enough to change it. */
  held: { side: Side; aside: number } | null
  /** The first wrong step. That step is not made. */
  mistake: Mistake | null
  /** Ended by a mistake or because the level is solved: the finger does nothing any more. */
  over: boolean
  readonly check: Check | undefined
}

/** Finger positions are followed in small bits, so a fast swipe doesn't skip cells. */
const BIT = 0.2
/** Further away than this from the last cell, the slide waits for the finger to come back. */
const LOST_AT = 1.5
const FOUND_AT = 0.5
/** Extra distance to change a complete piece or pass over it, so shooting past the end a little does nothing. */
const PASS = 0.35
/** Before anything is laid, only a finger this close to the straight line can leave a complete piece. */
const STRAIGHT = 0.4

/** With `check`, a slide can't put track in a cell that has none in the solution (SPEC §4.3). */
export function startSlide(board: Board, at: Cell, finger: SlidePoint, fixed: Board, check?: Check): Slide {
  return {
    kind: hasTrack(board, at) ? 'track' : cellView(board, at.r, at.c).kind === 'x' ? 'clear' : 'undecided',
    board,
    at,
    dir: null,
    steps: [],
    start: board,
    fixed,
    from: at,
    moved: false,
    finger,
    lost: false,
    held: null,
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
    s.held = hold(s, dx, dy, tuning)
    if (s.held) {
      const { side, aside } = s.held
      const { on, off } = place(side, dx, dy)
      if (on <= tuning.step + PASS && Math.abs(off) <= tuning.step) return
      s.held = null
      if (step(s, side, aside)) continue
    }
    // The side the finger is furthest over goes first; if that way is closed, the other one may do.
    const ways = [
      { side: (dx > 0 ? 'E' : 'W') as Side, d: Math.abs(dx), aside: Math.abs(dy) },
      { side: (dy > 0 ? 'S' : 'N') as Side, d: Math.abs(dy), aside: Math.abs(dx) },
    ]
      .map((way) => ({ ...way, over: way.d - tuning.step - extra(s, way.side, tuning) }))
      .filter(({ over }) => over > 0)
      .sort((a, b) => b.over - a.over)
    if (!ways.some(({ side, aside }) => step(s, side, aside))) {
      s.lost = far > LOST_AT
      return
    }
  }
}

/** How far the finger is to this side, and next to the straight line to it, in cells. */
function place(side: Side, dx: number, dy: number): { on: number; off: number } {
  const { dr, dc } = DELTA[side]
  return dc ? { on: dx * dc, off: dy } : { on: dy * dr, off: dx }
}

/**
 * A complete piece only changes once the finger is well over it (`PASS`), so shooting past the end does nothing.
 * But a finger that goes on from there to yet another cell with track did mean it, also when it cuts the corner.
 * So the slide holds on to such a piece from the moment the finger enters it, until it goes back or on.
 */
function hold(s: Slide, dx: number, dy: number, tuning: SlideTuning): Slide['held'] {
  if (s.kind !== 'track') return null
  const side = s.held?.side ?? (Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'E' : 'W') : dy > 0 ? 'S' : 'N')
  const { on, off } = place(side, dx, dy)
  const { dr, dc } = DELTA[side]
  const piece = { r: s.at.r + dr, c: s.at.c + dc }
  if (s.held) {
    const beside = { r: piece.r + (dc ? Math.sign(off) : 0), c: piece.c + (dc ? 0 : Math.sign(off)) }
    return on > 0.5 && (Math.abs(off) <= tuning.step || isTrack(s.board, beside)) ? s.held : null
  }
  const turn = s.dir && side !== s.dir ? tuning.turn : 0
  if (on <= tuning.step + turn || Math.abs(off) > STRAIGHT || extra(s, side, tuning) < PASS) return null
  if (!isTrack(s.board, piece) || !connectTo(s, side)) return null
  return { side, aside: Math.abs(off) }
}

/**
 * A track slide may start on any piece: as long as nothing is laid yet, the finger can cut
 * corners and picks the track up again wherever it touches it, such as at the loose end.
 */
function pickUp(s: Slide, p: SlidePoint): boolean {
  if (s.kind !== 'track' || !s.lost || hasLaid(s)) return false
  const cell = { r: Math.floor(p.y), c: Math.floor(p.x) }
  if (!sameTrack(s.board, s.at, cell)) return false
  s.at = cell
  s.dir = null
  s.steps = []
  s.lost = false
  return true
}

function hasLaid(s: Slide): boolean {
  return s.board !== s.start
}

function isTrack(b: Board, cell: Cell): boolean {
  return inBounds(b, cell.r, cell.c) && hasTrack(b, cell)
}

function isFull(b: Board, { r, c }: Cell): boolean {
  return trackSides(b, r, c).length >= 2
}

/** Extra distance the finger has to go for a step to this side. */
function extra(s: Slide, side: Side, tuning: SlideTuning): number {
  if (s.dir && side === OPPOSITE[s.dir]) return 0
  const turn = s.dir && side !== s.dir ? tuning.turn : 0
  if (s.kind !== 'track' || trackSides(s.board, s.at.r, s.at.c).includes(side)) return turn
  const next = { r: s.at.r + DELTA[side].dr, c: s.at.c + DELTA[side].dc }
  const full = isFull(s.board, s.at) || (inBounds(s.board, next.r, next.c) && isFull(s.board, next))
  return full ? Math.max(turn, PASS) : turn
}

/** The board with the last cell connected to the one on this side, keeping where the slide came from. Null if it can't. */
function connectTo(s: Slide, side: Side): Board | null {
  return connect(s.board, s.at, side, s.fixed, s.dir ? OPPOSITE[s.dir] : undefined)
}

/** `aside` is how far the finger is off the straight line, in cells. */
function step(s: Slide, side: Side, aside: number): boolean {
  const next = { r: s.at.r + DELTA[side].dr, c: s.at.c + DELTA[side].dc }
  const last = s.steps.at(-1)
  if (last && last.at.r === next.r && last.at.c === next.c) {
    s.steps.pop()
    s.at = last.at
    s.dir = last.dir
    return true
  }
  if (!inBounds(s.board, next.r, next.c)) return false
  const kind = s.kind === 'undecided' ? decide(s.board, next) : s.kind
  const board = kind === 'track' ? lay(s, side, next, aside) : mark(s, kind, next)
  if (!board) return false
  s.steps.push({ at: s.at, dir: s.dir })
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

/** The board after an X slide enters `next`. X marks are the player's own notes, so they are never checked. */
function mark(s: Slide, kind: SlideKind, next: Cell): Board {
  if (kind === 'x') return crossOut(s.board, [s.from, next])
  return kind === 'clear' ? clearX(s.board, [s.from, next]) : s.board
}

/**
 * The board after a track slide enters `next`, or null if it has to wait. The two cells are connected, whether
 * that is right or not: the game never tells (SPEC §4.3). Pieces on the way take the shape of the finger's path.
 * Given pieces can't change, so the slide passes over them and goes on behind them with a `?`.
 */
function lay(s: Slide, side: Side, next: Cell, aside: number): Board | null {
  if (trackSides(s.board, s.at.r, s.at.c).includes(side)) return s.board
  if (cellView(s.board, next.r, next.c).kind === 'x') return null
  const full = isFull(s.board, s.at)
  const turns = s.dir !== null && side !== s.dir
  // Nothing laid yet: the finger may just be cutting a corner on its way to the loose end.
  if (full && !hasLaid(s) && (aside > STRAIGHT || (turns && !hasTrack(s.board, next)))) return null
  const connected = connectTo(s, side)
  if (!connected && full && turns) return null
  if (s.check?.track(next) === false) {
    s.mistake = { cell: next, side: connected ? OPPOSITE[side] : null }
    return crossOut(s.board, [next])
  }
  return connected ?? markTrack(s.board, next) ?? s.board
}
