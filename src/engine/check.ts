import { CellMark, EdgeState, cellView, edgeId, getMark, type Board } from './board'
import type { Cell } from './game'
import type { Level } from './level'
import type { Side } from './pieces'
import { boardFromLevel } from './setup'

/** Compares moves with the solution (SPEC §4.3). */
export interface Check {
  /** Does the route go from this cell through this side? */
  edge(from: Cell, side: Side): boolean
  /** Is there track in this cell? */
  track(cell: Cell): boolean
  /** Is the whole route laid? X marks don't matter. */
  solved(board: Board): boolean
  /** Share of the solution found by the player, from 0 (as given) to 1 (solved). */
  progress(board: Board): number
}

export function createCheck(level: Level): Check {
  const solution = boardFromLevel(level, { solved: true })
  const route = [...solution.edges.keys()].filter((id) => solution.edges[id] === EdgeState.Track)
  const solved = (b: Board) => route.every((id) => b.edges[id] === EdgeState.Track)
  const atStart = known(boardFromLevel(level))
  return {
    edge: ({ r, c }, side) => solution.edges[edgeId(solution, r, c, side)] === EdgeState.Track,
    track: ({ r, c }) => cellView(solution, r, c).kind !== 'empty',
    solved,
    progress: (b) => (solved(b) ? 1 : Math.max(0, (known(b) - atStart) / (level.w * level.h - atStart))),
  }
}

/** Cells that are known: a full piece or an X counts as one, a loose end or a `?` as a half. */
function known(b: Board): number {
  let sum = 0
  for (let r = 0; r < b.h; r++) {
    for (let c = 0; c < b.w; c++) {
      const { kind } = cellView(b, r, c)
      sum += kind === 'piece' || kind === 'x' ? 1 : kind === 'empty' ? 0 : 0.5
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

/** What the player has found so far, as ids that stay the same during a game. Used for the score. */
export function facts(b: Board): { track: string[]; x: string[]; unknown: string[] } {
  const track = [...b.edges.keys()].filter((id) => b.edges[id] === EdgeState.Track).map((id) => `e${id}`)
  const x: string[] = []
  const unknown: string[] = []
  for (let r = 0; r < b.h; r++) {
    for (let c = 0; c < b.w; c++) {
      const mark = getMark(b, r, c)
      if (mark === CellMark.X) x.push(`x${r},${c}`)
      if (mark === CellMark.Track) unknown.push(`u${r},${c}`)
    }
  }
  return { track, x, unknown }
}
