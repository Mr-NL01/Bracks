/** The packs with one board size (SPEC §6.3), in the order of the level menu. */
export const SQUARE: [number, number][] = [
  [8, 8],
  [9, 9],
  [10, 10],
  [11, 11],
  [12, 12],
]
export const TALL: [number, number][] = [
  [8, 12],
  [10, 12],
  [10, 14],
  [12, 14],
  [12, 16],
]
/** The pages of such a pack: difficulty 1 to 4 is the tier of the solver (SPEC §7.4). */
export const DIFFICULTIES = ['Easy', 'Medium', 'Hard', 'Expert']
