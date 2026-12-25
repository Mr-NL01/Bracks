/**
 * Where the grid sits on screen, in CSS pixels (SPEC §6.2). Pure math, no UI.
 * The clue numbers sit in a gutter to the left of and above the grid. When the grid is
 * larger than the screen, the clues stay pinned to the edges while the grid moves under them.
 */

/** Room for the clue numbers, left and top. */
export const CLUE_GUTTER = 32
/** Part of the gutter only the clues use; the rest is for the entrance/exit stubs. */
export const CLUE_STRIP = 24
/** Room on the right and bottom, for the stubs. */
export const EDGE = 11
/** Cells never get bigger than this without zooming, or this when zoomed in. */
export const MAX_CELL = 60
export const MAX_ZOOMED_CELL = 76

export interface Size {
  width: number
  height: number
}

export interface Grid {
  w: number
  h: number
}

export interface Point {
  x: number
  y: number
}

/** Cell size, and the top left corner of the grid. */
export interface View extends Point {
  cell: number
}

/** The largest cell size that shows the whole board. */
export function fitCell(grid: Grid, size: Size): number {
  const across = (size.width - CLUE_GUTTER - EDGE) / grid.w
  const down = (size.height - CLUE_GUTTER - EDGE) / grid.h
  return Math.max(1, Math.min(across, down, MAX_CELL))
}

function clampAxis(at: number, length: number, room: number): number {
  const spare = room - CLUE_GUTTER - EDGE - length
  if (spare >= 0) return CLUE_GUTTER + spare / 2 // it fits: centre it
  return Math.min(CLUE_GUTTER, Math.max(CLUE_GUTTER + spare, at))
}

/** Keeps the cell size within limits and the grid on screen. */
export function clampView(view: View, grid: Grid, size: Size): View {
  const min = fitCell(grid, size)
  const cell = Math.min(Math.max(view.cell, min), Math.max(min, MAX_ZOOMED_CELL))
  return {
    cell,
    x: clampAxis(view.x, cell * grid.w, size.width),
    y: clampAxis(view.y, cell * grid.h, size.height),
  }
}

/** The whole board, centred. */
export function fitView(grid: Grid, size: Size): View {
  return clampView({ cell: 0, x: 0, y: 0 }, grid, size)
}

export function isZoomed(view: View, grid: Grid, size: Size): boolean {
  return view.cell > fitCell(grid, size) * 1.02
}

/**
 * Zooms by `factor` so that what was under `from` ends up under `to`:
 * the board follows the fingers in a pinch, a two-finger drag, or both at once.
 */
export function pinchView(start: View, factor: number, from: Point, to: Point, grid: Grid, size: Size): View {
  const { cell } = clampView({ ...start, cell: start.cell * factor }, grid, size)
  const scale = cell / start.cell
  return clampView({ cell, x: to.x - (from.x - start.x) * scale, y: to.y - (from.y - start.y) * scale }, grid, size)
}

/** Left (or top) edge of the pinned clue numbers. */
export function pinned(gridStart: number): number {
  return Math.max(0, gridStart - CLUE_GUTTER)
}
