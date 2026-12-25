import type { Board } from '../engine/board'
import { createCheck } from '../engine/check'
import type { Level } from '../engine/level'
import { boardFromLevel } from '../engine/setup'
import { boardAfter, solveByRules } from '../solver/rules'
import { SIZES } from './sizes'

/** How far along the level opens; the solver fills in the first part. */
export type Progress = 'start' | 'halfway' | 'almost'

export const PROGRESS: Progress[] = ['start', 'halfway', 'almost']

/** One level per size and tier, to try the board with. The levels of the game are in data/levels.ts. */
export function sampleLevels(pool: Level[]): Level[] {
  return SIZES.flatMap(([w, h]) =>
    [1, 2, 3, 4].flatMap((tier) => pool.find((l) => l.w === w && l.h === h && l.difficulty?.tier === tier) ?? []),
  )
}

/** Steps of the solver that are left to the player in 'almost'. */
const LAST_STEPS = 4

export function boardAt(level: Level, progress: Progress): Board {
  if (progress === 'start') return boardFromLevel(level)
  const { steps } = solveByRules(level)
  if (progress === 'halfway') return boardAfter(level, steps, Math.floor(steps.length / 2))
  // The last steps may only add X, so count back from the step that finishes the route.
  const check = createCheck(level)
  let n = steps.length
  while (n > 0 && check.solved(boardAfter(level, steps, n - 1))) n--
  return boardAfter(level, steps, Math.max(0, n - LAST_STEPS))
}
