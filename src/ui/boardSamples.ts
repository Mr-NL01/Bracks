import type { Board } from '../engine/board'
import type { Level } from '../engine/level'
import { boardFromLevel } from '../engine/setup'
import { boardAfter, solveByRules } from '../solver/rules'
import { SIZES } from './sizes'

/** How far along the board is shown. Until you can play (step 7), the solver fills it in. */
export type Progress = 'start' | 'halfway' | 'solved'

export const PROGRESS: Progress[] = ['start', 'halfway', 'solved']

/** One level per size and tier, to try the board with. They become real levels in step 17. */
export function sampleLevels(pool: Level[]): Level[] {
  return SIZES.flatMap(([w, h]) =>
    [1, 2, 3, 4].flatMap((tier) => pool.find((l) => l.w === w && l.h === h && l.difficulty?.tier === tier) ?? []),
  )
}

export function boardAt(level: Level, progress: Progress): Board {
  if (progress === 'start') return boardFromLevel(level)
  const { steps } = solveByRules(level)
  return boardAfter(level, steps, progress === 'solved' ? steps.length : Math.floor(steps.length / 2))
}
