import type { Given, Port, SolutionGrid } from '../engine/level'

/** What a solver needs to know about a level: everything except the solution. */
export interface Puzzle {
  w: number
  h: number
  entry: Port
  exit: Port
  rows: number[]
  cols: number[]
  givens: Given[]
}

export interface SolveOptions {
  /** Stop after this many solutions (default 2). */
  limit?: number
  /** Give up after this many search steps (default: no limit). */
  maxNodes?: number
  /** Use the short look-ahead before every guess (default true). */
  probe?: boolean
}

export interface SolveResult {
  /** Number of solutions found, at most `limit`. */
  count: number
  /** The solutions found (at most `limit`). */
  solutions: SolutionGrid[]
  /** Search steps used, a measure of how hard the puzzle was. */
  nodes: number
  /** True if `maxNodes` ran out before the search finished. */
  aborted: boolean
}
