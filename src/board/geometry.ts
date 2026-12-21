/** Plain board layout, in cell units. */
export const GUTTER = 1.0 // room for clues on the top and left
export const MARGIN = 0.32 // room for entrance/exit stubs on the bottom and right

/** Total board width in cell units, used to convert rendered width into a cell size. */
export function boardUnitsWide(w: number): number {
  return w + GUTTER + MARGIN
}
