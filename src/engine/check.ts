import { EdgeState, cellView, type Board } from './board'
import type { Cell } from './game'
import type { Level } from './level'
import { boardFromLevel } from './setup'

/** Compares moves with the solution (SPEC §4.3). */
export interface Check {
  /** Is there track in this cell? */
  track(cell: Cell): boolean
  /** Is there track in every cell of the route, whatever its connections? */
  allFound(board: Board): boolean
  /** Is the whole route laid? X marks don't matter. */
  solved(board: Board): boolean
  /**
   * Share of the track laid by the player, from 0 (as given) to 1 (solved). Doesn't tell whether X marks
   * or connections are right: with everything laid but not solved, it stops just before 1.
   */
  progress(board: Board): number
}

export function createCheck(level: Level): Check {
  const solution = boardFromLevel(level, { solved: true })
  const route = [...solution.edges.keys()].filter((id) => solution.edges[id] === EdgeState.Track)
  const solved = (b: Board) => route.every((id) => b.edges[id] === EdgeState.Track)
  const cells = trackCells(solution)
  const atStart = laid(boardFromLevel(level))
  return {
    track: ({ r, c }) => cellView(solution, r, c).kind !== 'empty',
    allFound: (b) => {
      const found = new Set(trackCells(b))
      return cells.every((cell) => found.has(cell))
    },
    solved,
    progress: (b) => (solved(b) ? 1 : Math.min(0.99, Math.max(0, (laid(b) - atStart) / (laid(solution) - atStart)))),
  }
}

/** Track cells: a full piece counts as one, a loose end or a `?` as a half. */
function laid(b: Board): number {
  let sum = 0
  for (let r = 0; r < b.h; r++) {
    for (let c = 0; c < b.w; c++) {
      const { kind } = cellView(b, r, c)
      sum += kind === 'piece' ? 1 : kind === 'empty' || kind === 'x' ? 0 : 0.5
    }
  }
  return sum
}

/** A clue is done when its line has exactly enough track cells, and over when it has too many. */
export type ClueState = 'open' | 'done' | 'over'

export function clueStates(level: Level, b: Board): { rows: ClueState[]; cols: ClueState[] } {
  const rows = level.rows.map(() => 0)
  const cols = level.cols.map(() => 0)
  for (let r = 0; r < b.h; r++) {
    for (let c = 0; c < b.w; c++) {
      const { kind } = cellView(b, r, c)
      if (kind === 'empty' || kind === 'x') continue
      rows[r]!++
      cols[c]!++
    }
  }
  const state = (n: number, clue: number) => (n === clue ? 'done' : n > clue ? 'over' : 'open')
  return { rows: rows.map((n, r) => state(n, level.rows[r]!)), cols: cols.map((n, c) => state(n, level.cols[c]!)) }
}

/** The cells with track, as numbers. Used for the score: these are always right, unlike X marks and connections. */
export function trackCells(b: Board): number[] {
  return [...b.marks.keys()].filter((i) => {
    const { kind } = cellView(b, Math.floor(i / b.w), i % b.w)
    return kind !== 'empty' && kind !== 'x'
  })
}
