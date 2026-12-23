import { CellMark, EdgeState, cellView, cloneBoard, getEdge, getMark, inBounds, setEdge, setMark, trackSides, type Board } from './board'
import { DELTA, OPPOSITE, type Side } from './pieces'

/**
 * The player's moves (SPEC §4.2) and the undo history. Boards are never changed in place:
 * every move gives a new board, so undo is simply going back to an earlier one.
 * Nothing is checked against the solution yet (step 8).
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

export interface GameView {
  board: Board
  canUndo: boolean
}

/** One level being played: the board, a slide in progress, and the history for undo. */
export interface Game {
  /** The board without a slide that is still going on. */
  readonly board: Board
  /** What to draw. A new object only when something changed. */
  view(): GameView
  /** Shows a slide in progress, without adding it to the history. */
  preview(board: Board): void
  /** Finishes one action: one step for undo. */
  commit(board: Board): void
  /** Changes the result of the last action, still as one step for undo. */
  amend(board: Board): void
  undo(): void
  subscribe(listener: () => void): () => void
}

export function createGame(start: Board): Game {
  let board = start
  let past: Board[] = []
  let sliding: Board | null = null
  let view: GameView = { board, canUndo: false }
  const listeners = new Set<() => void>()
  const changed = () => {
    view = { board: sliding ?? board, canUndo: past.length > 0 }
    listeners.forEach((fn) => fn())
  }
  return {
    get board() {
      return board
    },
    view: () => view,
    preview(next) {
      sliding = next
      changed()
    },
    commit(next) {
      sliding = null
      if (next !== board) {
        past = [...past, board]
        board = next
      }
      changed()
    },
    amend(next) {
      sliding = null
      board = next
      changed()
    },
    undo() {
      const last = past.at(-1)
      if (!last || sliding) return
      past = past.slice(0, -1)
      board = last
      changed()
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}
