import type { TechniqueId } from '../solver/techniques'

/** Difficulty score (SPEC §7.4): points per use of a technique. */
export const TECHNIQUE_WEIGHTS: Record<TechniqueId, number> = {
  zeroLine: 1,
  lineFull: 1,
  lineNeedsAll: 1,
  forced: 1,
  border: 1,
  deadEnd: 2,
  cornerCell: 3,
  noLoops: 5,
  noEarlyFinish: 5,
  parity: 8,
  lineBudget: 7,
  lookAhead: 15,
}

/** Extra points each time no tier 1 move was available. */
export const NO_EASY_MOVE_BONUS = 3

/** T12: how many easy steps the look-ahead may think through before the clash (SPEC §7.4: 1–2). */
export const LOOK_AHEAD_STEPS = 2

/** Pool quality filter (SPEC §7.2 step 6): share of route cells that turn, and number of different clues. */
export const MIN_TURN_SHARE = 0.35
export const MIN_CLUE_VARIETY = 4
/** Largest share of all cells that may be given, so a level doesn't look half finished at the start. */
export const MAX_GIVEN_SHARE = 0.11
/** Smallest share of all cells where the player still has to lay track, so there is enough to do. */
export const MIN_TRACK_TO_LAY = 0.34

/** The feel of the controls (SPEC §4.2). Try other values in the tuning panel on the game board. */
export const DEFAULT_TUNING = {
  /** Longest time between two taps of a double tap, in milliseconds. */
  doubleTapMs: 250,
  /** How far from the middle of a cell a slide enters the next one, in cells (0.5 = its edge). */
  step: 0.6,
  /** Extra distance to turn a corner, in cells. */
  turn: 0.12,
  /** Sliding back removes the last step. To be decided in the step 7 playtest. */
  back: true,
}

/** Moves in the first moments of a touch wait this long, so a pinch never counts as a wrong move. */
export const PINCH_GRACE_MS = 70

/** Hearts at the start of a level, and after "Keep going" (SPEC §4.3). */
export const HEARTS = 3

/** Points for each newly found fact, times the combo (SPEC §4.5). Every fact counts once per game. */
export const POINTS = {
  /** Two cells connected. */
  track: 10,
  x: 5,
  /** A `?` tile. */
  unknown: 5,
}

/** A correct move within this time after the last one raises the combo. */
export const COMBO_MS = 2500
/** Shown from combo ×2 on; the last one is also the highest combo. */
export const COMBO_WORDS = ['Nice', 'Smooth', 'On Track!', 'Full Steam!', 'Express!', 'Bullet Train!']
