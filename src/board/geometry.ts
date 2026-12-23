/** Plain board layout, in cell units. */
export const GUTTER = 1.1 // room for clues on the top and left
export const MARGIN = 0.32 // room for entrance/exit stubs on the bottom and right

/** Height of a digit compared to the font size, in the game's font. */
export const DIGIT_HEIGHT = 0.61

/**
 * Where to put the baseline of a digit or `?` so it looks vertically centred on `middle`:
 * half the height of a digit lower. (`dominant-baseline: central` sits too high on the
 * iPhone's rounded font.)
 */
export function baseline(middle: number, fontSize: number): number {
  return middle + (fontSize * DIGIT_HEIGHT) / 2
}

/** Total board width in cell units, used to convert rendered width into a cell size. */
export function boardUnitsWide(w: number): number {
  return w + GUTTER + MARGIN
}

/** The two strokes of the X in a cell, in cell units. */
export function crossStrokes(r: number, c: number): [string, string] {
  return [`M ${c + 0.32} ${r + 0.32} l 0.36 0.36`, `M ${c + 0.68} ${r + 0.32} l -0.36 0.36`]
}

export function crossPath(r: number, c: number): string {
  return crossStrokes(r, c).join(' ')
}
