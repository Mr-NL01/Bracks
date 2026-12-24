import { HEARTS } from '../data/config'
import { CellMark, EdgeState, cellView, cloneBoard, getEdge, getMark, inBounds, setEdge, setMark, trackSides, type Board } from './board'
import { createCheck, type Check } from './check'
import { createClock } from './clock'
import type { Level } from './level'
import { DELTA, OPPOSITE, type Side } from './pieces'
import { changes, packBoard, unpackBoards, type SavedGame } from './saved'
import { createScorer, type Score } from './score'
import { boardFromLevel } from './setup'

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

/** How many cells you can follow the track from a cell through one of its sides. */
function stretch(b: Board, cell: Cell, first: Side): number {
  let { r, c } = cell
  let side: Side | undefined = first
  for (let n = 0; ; n++) {
    r += DELTA[side].dr
    c += DELTA[side].dc
    if (!inBounds(b, r, c) || (r === cell.r && c === cell.c)) return n
    const came: Side = OPPOSITE[side]
    side = trackSides(b, r, c).find((s) => s !== came)
    if (!side) return n + 1
  }
}

/** Takes a connection away. Both cells still have track, so without any other connection they become a `?`. */
export function disconnect(b: Board, { r, c }: Cell, side: Side): void {
  setEdge(b, r, c, side, EdgeState.Unknown)
  for (const cell of [{ r, c }, { r: r + DELTA[side].dr, c: c + DELTA[side].dc }]) {
    if (inBounds(b, cell.r, cell.c) && trackSides(b, cell.r, cell.c).length === 0) setMark(b, cell.r, cell.c, CellMark.Track)
  }
}

/** The sides the player may change: those that were not there at the start of the level. */
function freeSides(b: Board, { r, c }: Cell, fixed: Board): Side[] {
  return trackSides(b, r, c).filter((s) => getEdge(fixed, r, c, s) !== EdgeState.Track)
}

/**
 * Makes room for one more connection in a cell: a complete piece loses the side with the shortest
 * stretch of track, but never `keep` or a fixed side. False if that is not possible.
 */
function makeRoom(b: Board, cell: Cell, fixed: Board, keep?: Side): boolean {
  if (trackSides(b, cell.r, cell.c).length < 2) return true
  const [drop] = freeSides(b, cell, fixed)
    .filter((s) => s !== keep)
    .sort((x, y) => stretch(b, cell, x) - stretch(b, cell, y))
  if (!drop) return false
  disconnect(b, cell, drop)
  return true
}

/**
 * Lays track from a cell into its neighbour, right or wrong. Complete pieces change shape to fit it; track
 * that is on the `fixed` board stays (SPEC §4.2). `keep` is the side of `from` that should stay.
 * The same board if they were already connected. Null if it can't: off the grid, onto an X, or no room.
 */
export function connect(b: Board, from: Cell, side: Side, fixed: Board = b, keep?: Side): Board | null {
  const to = { r: from.r + DELTA[side].dr, c: from.c + DELTA[side].dc }
  if (!inBounds(b, to.r, to.c)) return null
  if (getEdge(b, from.r, from.c, side) === EdgeState.Track) return b
  if (cellView(b, to.r, to.c).kind === 'x') return null
  const next = cloneBoard(b)
  if (!makeRoom(next, from, fixed, keep) || !makeRoom(next, to, fixed)) return null
  setEdge(next, from.r, from.c, side, EdgeState.Track)
  return next
}

/** Takes away the connections the player made in a cell; null if there are none. */
export function loosen(b: Board, cell: Cell, fixed: Board): Board | null {
  const sides = freeSides(b, cell, fixed)
  if (sides.length === 0) return null
  const next = cloneBoard(b)
  for (const side of sides) disconnect(next, cell, side)
  return next
}

/** Track in a cell where there is none in the solution. */
export interface Mistake {
  cell: Cell
  /** The side it came in from, or null for a `?` tile. */
  side: Side | null
}

/** Points earned with one whole move. */
export interface Gain {
  points: number
  cell: Cell
}

export type GameStatus = 'playing' | 'outOfHearts' | 'solved'

/** Everything the screen shows about a game. */
export interface GameView {
  board: Board
  canUndo: boolean
  status: GameStatus
  hearts: number
  mistakes: number
  hints: number
  /** "Keep going" was used after running out of hearts: at most one star (SPEC §4.3). */
  keptGoing: boolean
  score: Score
  progress: number
  /** Every track cell is found, but the level is not solved: only connections are left. */
  onlyConnect: boolean
  /** The last mistake; a new object each time, to show it again. */
  missed: Mistake | null
  /** Where the player's last move is or ended; null when the board changed in another way, such as undo. */
  at: Cell | null
  /** What the last scoring move earned, and where; a new object each time. */
  gain: Gain | null
}

/** One level being played: the board, a move in progress, and the history for undo. */
export interface Game {
  /** The board without a move that is still going on. */
  readonly board: Board
  /** Compares moves with the solution; undefined when playing without checking. */
  readonly check: Check | undefined
  /** The board at the start of the level. Its track can't be changed. */
  readonly fixed: Board
  /** What to draw. A new object only when something changed. */
  view(): GameView
  /** Play time so far, in milliseconds. */
  elapsed(): number
  /** Shows a slide in progress. What it found so far is right and counts for the score. */
  preview(board: Board, at?: Cell): void
  /** Finishes one move: one step for undo. */
  commit(board: Board, at?: Cell): void
  /** Changes the result of the last move, still as one step for undo. */
  amend(board: Board, at?: Cell): void
  /** Wrong track was refused: costs a heart. */
  mistake(mistake: Mistake): void
  /** The player paid for a hint: that counts for the stars, also when it is undone. */
  countHint(): void
  /** Carries out a hint: one step for undo, without points. */
  assist(board: Board, at: Cell): void
  undo(): void
  /** Starts the level over. */
  retry(): void
  /** Goes on with new hearts after running out. */
  keepGoing(): void
  /** New hearts after losing the last one, in practice. */
  refill(): void
  /** The app went to the background or came back: time only counts while playing. */
  setActive(active: boolean): void
  /** What to keep so the game can go on later; null before the first move and once it is solved. */
  save(): SavedGame | null
  /** A slide is going on: the board to save is not there yet. */
  readonly moving: boolean
  subscribe(listener: () => void): () => void
}

/**
 * Without a level nothing is checked: every move is accepted and the game never ends.
 * With `saved`, the game goes on where it was; if that doesn't fit the level, it starts over.
 * In `practice`, hearts never run out: at 0 the game goes on, until `refill` or the next mistake gives new ones.
 */
export function createGame(
  start: Board,
  level?: Level,
  now: () => number = () => performance.now(),
  saved?: SavedGame,
  { practice = false }: { practice?: boolean } = {},
): Game {
  const check = level && createCheck(level)
  const fresh = () => ({
    board: start,
    past: [] as Board[],
    /** The board with a move in progress. */
    shown: null as Board | null,
    status: (check?.solved(start) ? 'solved' : 'playing') as GameStatus,
    hearts: HEARTS,
    mistakes: 0,
    hints: 0,
    keptGoing: false,
    missed: null as GameView['missed'],
    at: null as Cell | null,
    gain: null as Gain | null,
    /** Points before the move that is going on. */
    banked: 0,
    started: false,
    move: 0,
    clock: createClock(),
    scorer: createScorer(start),
  })
  let g = fresh()
  const boards = saved && unpackBoards(start.w, start.h, saved)
  if (saved && boards && !check?.solved(boards.board)) {
    const { hearts, mistakes, hints = 0, keptGoing, points } = saved
    g = {
      ...g,
      ...boards,
      ...{ hearts: practice && hearts <= 0 ? HEARTS : hearts, mistakes, hints, keptGoing },
      status: hearts > 0 || practice ? 'playing' : 'outOfHearts',
      banked: points,
      started: true,
      clock: createClock(saved.elapsed),
      scorer: createScorer(start, saved),
    }
  }
  let active = true

  const draw = (): GameView => {
    const board = g.shown ?? g.board
    return {
      board,
      canUndo: g.past.length > 0 && g.status === 'playing',
      status: g.status,
      hearts: g.hearts,
      mistakes: g.mistakes,
      hints: g.hints,
      keptGoing: g.keptGoing,
      score: g.scorer.score,
      progress: check?.progress(board) ?? 0,
      onlyConnect: g.status !== 'solved' && !!check?.allFound(board) && !check.solved(board),
      missed: g.missed,
      at: g.at,
      gain: g.gain,
    }
  }
  /** The end of a move: what did it earn? */
  const bank = () => {
    const { points } = g.scorer.score
    if (points > g.banked && g.at) g.gain = { points: points - g.banked, cell: g.at }
    g.banked = points
  }
  let view = draw()
  const listeners = new Set<() => void>()
  const changed = () => {
    if (g.started && active && g.status === 'playing') g.clock.run(now())
    else g.clock.pause(now())
    view = draw()
    listeners.forEach((fn) => fn())
  }

  const commit = (next: Board, at?: Cell) => {
    g.shown = null
    g.at = at ?? null
    if (next !== g.board) {
      g.past.push(g.board)
      g.board = next
      g.started = true
      g.scorer.award(next, g.move, now())
      if (check?.solved(next)) g.status = 'solved'
    }
    bank()
    g.move++
    changed()
  }

  return {
    get board() {
      return g.board
    },
    check,
    fixed: level ? boardFromLevel(level) : start,
    view: () => view,
    elapsed: () => g.clock.elapsed(now()),
    preview(next, at) {
      g.shown = next
      g.at = at ?? null
      g.started = true
      g.scorer.award(next, g.move, now())
      changed()
    },
    commit,
    amend(next, at) {
      g.board = next
      g.at = at ?? null
      g.scorer.award(next, g.move++, now())
      bank()
      changed()
    },
    mistake(mistake) {
      g.shown = null
      g.started = true
      g.mistakes++
      if (practice && g.hearts <= 0) g.hearts = HEARTS
      g.hearts--
      g.missed = { ...mistake }
      g.scorer.miss()
      if (g.hearts <= 0 && !practice) g.status = 'outOfHearts'
      changed()
    },
    countHint() {
      g.hints++
      g.started = true
      changed()
    },
    assist(next, at) {
      g.scorer.skip(next)
      commit(next, at)
    },
    undo() {
      if (g.shown || g.status !== 'playing') return
      const last = g.past.pop()
      if (!last) return
      g.board = last
      g.at = null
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
    refill() {
      if (!practice || g.hearts > 0) return
      g.hearts = HEARTS
      changed()
    },
    setActive(next) {
      active = next
      changed()
    },
    save() {
      if (!g.started || g.status === 'solved') return null
      const { points, best } = g.scorer.score
      return {
        board: packBoard(g.board),
        past: g.past.map((before, i) => changes(g.past[i + 1] ?? g.board, before)),
        hearts: g.hearts,
        mistakes: g.mistakes,
        hints: g.hints,
        keptGoing: g.keptGoing,
        points,
        bestCombo: best,
        scored: g.scorer.scored,
        elapsed: Math.round(g.clock.elapsed(now())),
      }
    },
    get moving() {
      return g.shown !== null
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}
