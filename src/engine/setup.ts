import { EdgeState, createBoard, placePiece, setEdge, type Board } from './board'
import { parseSolution, type Level } from './level'

/**
 * The board a level starts with: entrance and exit edges plus the given pieces.
 * With `solved: true`, every piece of the solution is laid as well.
 */
export function boardFromLevel(level: Level, opts: { solved?: boolean } = {}): Board {
  const b = createBoard(level.w, level.h)
  setEdge(b, level.entry.r, level.entry.c, level.entry.side, EdgeState.Track)
  setEdge(b, level.exit.r, level.exit.c, level.exit.side, EdgeState.Track)
  for (const g of level.givens) placePiece(b, g.r, g.c, g.p)
  if (opts.solved) {
    parseSolution(level.solution, level.w, level.h).forEach((row, r) =>
      row.forEach((p, c) => {
        if (p) placePiece(b, r, c, p)
      }),
    )
  }
  return b
}
