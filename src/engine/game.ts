import { HEARTS } from '../data/config'
import { CellMark, EdgeState, cellView, cloneBoard, getEdge, getMark, inBounds, setEdge, setMark, trackSides, type Board } from './board'
import { createCheck, type Check } from './check'
import { createClock } from './clock'
import type { Level } from './level'
import { DELTA, OPPOSITE, type Side } from './pieces'
import { createScorer, type Score } from './score'

/**
 * The player's moves (SPEC §4.2) and the undo history. Boards are never changed in place:
 * every move gives a new board, so undo is simply going back to an earlier one.
 * These functions only know what is possible, not what is right: that is up to `Check`.
 */

export interface Cell {
  r: number
  c: number
}

export function hasTrack(b: Board, { r, c }: Cell): boolean {
  const { kind } = cellView(b, r, c)
  return kind !== 'empty' && kind !== 'x'
}

/** One tap: empty becomes X, X becomes empty. Null on a cell with track: a tap does nothing there. */
export function toggleX(b: Board, cell: Cell): Board | null {
  if (hasTrack(b, cell)) return null
  const next = cloneBoard(b)
  setMark(next, cell.r, cell.c, getMark(b, cell.r, cell.c) === CellMark.X ? CellMark.None : CellMark.X)
  return next
}

/** Double tap: an empty or X cell becomes a `?` tile. Null on a cell with track. */
export function markTrack(b: Board, cell: Cell): Board | null {
  if (hasTrack(b, cell)) return null
  const next = cloneBoard(b)
  setMark(next, cell.r, cell.c, CellMark.Track)
  return next
}

/** X on every listed cell that is still empty; the same board if there is none. */
export function crossOut(b: Board, cells: Cell[]): Board {
  const empty = cells.filter(({ r, c }) => cellView(b, r, c).kind === 'empty')
  if (empty.length === 0) return b
  const next = cloneBoard(b)
  for (const { r, c } of empty) setMark(next, r, c, CellMark.X)
  return next
}

/** Clears the X on every listed cell that has one; the same board if there is none. */
export function clearX(b: Board, cells: Cell[]): Board {
  const crossed = cells.filter(({ r, c }) => cellView(b, r, c).kind === 'x')
  if (crossed.length === 0) return b
  const next = cloneBoard(b)
  for (const { r, c } of crossed) setMark(next, r, c, CellMark.None)
  return next
}

/** Whether two cells lie on the same connected stretch of track. */
export function sameTrack(b: Board, from: Cell, to: Cell): boolean {
  return trackSides(b, from.r, from.c).some((first) => {
    let { r, c } = from
    let side: Side | undefined = first
    while (side) {
      r += DELTA[side].dr
      c += DELTA[side].dc
      if (!inBounds(b, r, c) || (r === from.r && c === from.c)) return false
      if (r === to.r && c === to.c) return true
      const came: Side = OPPOSITE[side]
      side = trackSides(b, r, c).find((s) => s !== came)
    }
    return false
  })
}

/**
 * Lays track from a cell into its neighbour. The same board if they were already connected.
 * Null if it can't: off the grid, onto an X, or through a cell that already has a full piece.
 */
export function connect(b: Board, from: Cell, side: Side): Board | null {
  const r = from.r + DELTA[side].dr
  const c = from.c + DELTA[side].dc
  if (!inBounds(b, r, c)) return null
  if (getEdge(b, from.r, from.c, side) === EdgeState.Track) return b
  if (cellView(b, r, c).kind === 'x') return null
  if (trackSides(b, from.r, from.c).length >= 2 || trackSides(b, r, c).length >= 2) return null
  const next = cloneBoard(b)
  setEdge(next, from.r, from.c, side, EdgeState.Track)
  return next
}

export type GameStatus = 'playing' | 'outOfHearts' | 'solved'

/** Everything the screen shows about a game. */
export interface GameView {
  board: Board
  canUndo: boolean
  status: GameStatus
  hearts: number
  mistakes: number
  /** "Keep going" was used after running out of hearts: at most one star (SPEC §4.3). */
  keptGoing: boolean
  score: Score
  progress: number
  /** The last mistake; a new object each time, to show it again. */
  missed: { cell: Cell } | null
}

/** One level being played: the board, a move in progress, and the history for undo. */
export interface Game {
  /** The board without a move that is still going on. */
  readonly board: Board
  /** Compares moves with the solution; undefined when playing without checking. */
  readonly check: Check | undefined
  /** What to draw. A new object only when something changed. */
  view(): GameView
  /** Play time so far, in milliseconds. */
  elapsed(): number
  /** Shows a tap that may still become a double tap: not checked and not counted yet. */
  tentative(board: Board): void
  /** Shows a slide in progress. What it found so far is right and counts for the score. */
  preview(board: Board): void
  /** Finishes one move: one step for undo. */
  commit(board: Board): void
  /** A wrong move was refused in this cell. */
  mistake(cell: Cell): void
  undo(): void
  /** Starts the level over. */
  retry(): void
  /** Goes on with new hearts after running out. */
  keepGoing(): void
  /** The app went to the background or came back: time only counts while playing. */
  setActive(active: boolean): void
  subscribe(listener: () => void): () => void
}

/** Without a level nothing is checked: every move is accepted and the game never ends. */
export function createGame(start: Board, level?: Level, now: () => number = () => performance.now()): Game {
  const check = level && createCheck(level)
  const fresh = () => ({
    board: start,
    past: [] as Board[],
    /** The board with a move in progress. */
    shown: null as Board | null,
    /** `shown` is a tap that is not checked yet. */
    waiting: false,
    status: (check?.solved(start) ? 'solved' : 'playing') as GameStatus,
    hearts: HEARTS,
    mistakes: 0,
    keptGoing: false,
    missed: null as GameView['missed'],
    started: false,
    move: 0,
    clock: createClock(),
    scorer: createScorer(start),
  })
  let g = fresh()
  let active = true

  const draw = (): GameView => {
    const board = g.shown ?? g.board
    return {
      board,
      canUndo: (g.past.length > 0 || g.waiting) && g.status === 'playing',
      status: g.status,
      hearts: g.hearts,
      mistakes: g.mistakes,
      keptGoing: g.keptGoing,
      score: g.scorer.score,
      progress: check?.progress(board) ?? 0,
      missed: g.missed,
    }
  }
  let view = draw()
  const listeners = new Set<() => void>()
  const changed = () => {
    if (g.started && active && g.status === 'playing') g.clock.run(now())
    else g.clock.pause(now())
    view = draw()
    listeners.forEach((fn) => fn())
  }

  return {
    get board() {
      return g.board
    },
    check,
    view: () => view,
    elapsed: () => g.clock.elapsed(now()),
    tentative(next) {
      g.shown = next
      g.waiting = true
      g.started = true
      changed()
    },
    preview(next) {
      g.shown = next
      g.waiting = false
      g.started = true
      g.scorer.award(next, g.move, now())
      changed()
    },
    commit(next) {
      g.shown = null
      g.waiting = false
      if (next !== g.board) {
        g.past.push(g.board)
        g.board = next
        g.started = true
        g.scorer.award(next, g.move, now())
        if (check?.solved(next)) g.status = 'solved'
      }
      g.move++
      changed()
    },
    mistake(cell) {
      g.shown = null
      g.waiting = false
      g.started = true
      g.mistakes++
      g.hearts--
      g.missed = { cell }
      g.scorer.miss()
      if (g.hearts <= 0) g.status = 'outOfHearts'
      changed()
    },
    undo() {
      if (g.shown || g.status !== 'playing') return
      const last = g.past.pop()
      if (!last) return
      g.board = last
      changed()
    },
    retry() {
      g = fresh()
      changed()
    },
    keepGoing() {
      if (g.status !== 'outOfHearts') return
      g.status = 'playing'
      g.hearts = HEARTS
      g.keptGoing = true
      changed()
    },
    setActive(next) {
      active = next
      changed()
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}
