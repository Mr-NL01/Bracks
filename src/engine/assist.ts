import { CellMark, EdgeState, cellView, cloneBoard, inBounds, setEdge, setMark, trackSides, type Board } from './board'
import { disconnect, type Cell } from './game'
import { DELTA, type Side } from './pieces'

/** Compares a board with the solved one, for the hints (SPEC §5). Unlike moves, this may give answers away. */

export interface Connection extends Cell {
  side: Side
}

export interface Wrong {
  /** X marks on cells that have track. */
  crosses: Cell[]
  /** Connections that are not on the route. */
  connections: Connection[]
}

function allCells({ w, h }: Board): Cell[] {
  return Array.from({ length: w * h }, (_, i) => ({ r: Math.floor(i / w), c: i % w }))
}

/** The connections of a cell that are not on the route. */
function wrongSides(b: Board, solution: Board, { r, c }: Cell): Side[] {
  const right = trackSides(solution, r, c)
  return trackSides(b, r, c).filter((side) => !right.includes(side))
}

export function findWrong(b: Board, solution: Board): Wrong {
  const cells = allCells(b)
  return {
    crosses: cells.filter(({ r, c }) => cellView(b, r, c).kind === 'x' && cellView(solution, r, c).kind !== 'empty'),
    // Two cells share each connection: listing only two of the sides finds every one once.
    connections: cells.flatMap((cell) =>
      wrongSides(b, solution, cell)
        .filter((side) => side === 'E' || side === 'S')
        .map((side) => ({ ...cell, side })),
    ),
  }
}

/** The board without its wrong X marks and connections. */
export function putRight(b: Board, { crosses, connections }: Wrong): Board {
  const next = cloneBoard(b)
  for (const { r, c } of crosses) setMark(next, r, c, CellMark.None)
  for (const { side, ...cell } of connections) disconnect(next, cell, side)
  return next
}

/** Puts the true content of a cell on the board: its piece or an X. Null if that is there already. */
export function reveal(b: Board, solution: Board, cell: Cell): Board | null {
  const { r, c } = cell
  const sides = trackSides(solution, r, c)
  const has = trackSides(b, r, c)
  if (sides.length === 0 ? cellView(b, r, c).kind === 'x' : has.length === sides.length && sides.every((s) => has.includes(s))) return null
  const next = cloneBoard(b)
  for (const side of wrongSides(b, solution, cell)) disconnect(next, cell, side)
  setMark(next, r, c, sides.length === 0 ? CellMark.X : CellMark.None)
  for (const side of sides) {
    const other = { r: r + DELTA[side].dr, c: c + DELTA[side].dc }
    if (inBounds(b, other.r, other.c)) {
      // The neighbour has track too: a wrong X or connection there makes way.
      if (cellView(next, other.r, other.c).kind === 'x') setMark(next, other.r, other.c, CellMark.None)
      for (const wrong of wrongSides(next, solution, other)) disconnect(next, other, wrong)
    }
    setEdge(next, r, c, side, EdgeState.Track)
  }
  return next
}
