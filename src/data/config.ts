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
}

/** Extra points each time no tier 1 move was available. */
export const NO_EASY_MOVE_BONUS = 3
