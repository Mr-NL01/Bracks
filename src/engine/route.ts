import { parseSolution, type Level } from './level'
import { DELTA, OPPOSITE, otherSide, type Piece, type Side } from './pieces'

export interface RouteCell {
  r: number
  c: number
  piece: Piece
  /** The side the route comes in through, and the side it leaves through. */
  from: Side
  to: Side
}

/** The cells of the finished track, from the entrance to the exit. */
export function routeCells(level: Level): RouteCell[] {
  const grid = parseSolution(level.solution, level.w, level.h)
  const cells: RouteCell[] = []
  let { r, c, side: from } = level.entry
  for (let piece = grid[r]?.[c]; piece && cells.length < level.w * level.h; piece = grid[r]?.[c]) {
    const to = otherSide(piece, from)
    cells.push({ r, c, piece, from, to })
    r += DELTA[to].dr
    c += DELTA[to].dc
    from = OPPOSITE[to]
  }
  return cells
}
