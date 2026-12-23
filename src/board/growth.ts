import { MOTION } from '../data/config'
import { cellView, inBounds, trackSides, type Board } from '../engine/board'
import type { Cell } from '../engine/game'
import { DELTA, OPPOSITE, pieceSides, type Side } from '../engine/pieces'

/** How the new track in one cell is drawn (SPEC §9.2). Times in milliseconds. */
export interface Growth {
  /** Drawn against the direction of the shape (see `TrackShape`). */
  reverse: boolean
  /** The part that was already there: 0, or 0.5 for a loose end that became a piece. */
  start: number
  delay: number
  ms: number
}

const id = (b: Board, { r, c }: Cell) => r * b.w + c

/**
 * The track that is new in `after`, in the order the finger laid it: towards `at`, where the finger is now.
 * A quick swipe can lay many cells at once; those are drawn one after the other, faster if there are more.
 * By cell number (row × width + column).
 */
export function growth(before: Board, after: Board, at: Cell): Map<number, Growth> {
  /** Cells with new connections, and which sides those are. */
  const fresh = new Map<number, { cell: Cell; sides: Side[] }>()
  for (let r = 0; r < after.h; r++) {
    for (let c = 0; c < after.w; c++) {
      const old = trackSides(before, r, c)
      const sides = trackSides(after, r, c).filter((s) => !old.includes(s))
      if (sides.length > 0) fresh.set(id(after, { r, c }), { cell: { r, c }, sides })
    }
  }

  const grown = new Map<number, Growth>()
  const distance = ({ r, c }: Cell) => Math.abs(r - at.r) + Math.abs(c - at.c)
  // Stretches of new track, the one furthest from the finger first. Each starts at a cell with one new side.
  const starts = [...fresh.values()].sort((a, b) => a.sides.length - b.sides.length || distance(b.cell) - distance(a.cell))
  for (const start of starts) {
    if (grown.has(id(after, start.cell))) continue
    const stretch: { cell: Cell; from: Side | null; halves: number }[] = []
    let cell: Cell | null = start.cell
    let from: Side | null = null
    while (cell) {
      const here = fresh.get(id(after, cell))
      if (!here || stretch.some((s) => s.cell === here.cell)) break
      stretch.push({ cell: here.cell, from, halves: here.sides.length })
      const out: Side | undefined = here.sides.find((s) => s !== from)
      if (!out) break
      const next: Cell = { r: cell.r + DELTA[out].dr, c: cell.c + DELTA[out].dc }
      cell = inBounds(after, next.r, next.c) ? next : null
      from = OPPOSITE[out]
    }
    const half = Math.min(MOTION.draw / 2, MOTION.longestDraw / stretch.reduce((n, s) => n + s.halves, 0))
    let done = 0
    for (const { cell, from, halves } of stretch) {
      const view = cellView(after, cell.r, cell.c)
      const { sides } = fresh.get(id(after, cell))!
      const time = { delay: done * half, ms: halves * half }
      done += halves
      if (view.kind === 'piece') {
        // A side that was already there stays in view; the rest is drawn from there.
        const [first, second] = pieceSides(view.piece)
        const old = [first, second].find((s) => !sides.includes(s))
        grown.set(id(after, cell), { reverse: (old ?? from ?? first) !== first, start: old ? 0.5 : 0, ...time })
      } else {
        // Where the stretch starts, a loose end is drawn from the middle of the cell outwards.
        grown.set(id(after, cell), { reverse: from === null, start: 0, ...time })
      }
    }
  }
  return grown
}
