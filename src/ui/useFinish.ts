import { useCallback, useEffect, useState } from 'react'
import { FINISH } from '../data/config'
import type { GameStatus } from '../engine/game'
import { reducedMotion } from './reducedMotion'

/**
 * The end of a level (SPEC §9.3): the clues flash, the light runs along the track, and just before it is
 * there the stats card comes up. `rest` replaces the light with reduced motion: only the golden track.
 */
export type FinishPhase = 'flash' | 'run' | 'rest' | 'card'

/** How long the light takes: longer for a longer route, within limits. */
export function runTime(pieces: number): number {
  return Math.min(FINISH.longestRun, Math.max(FINISH.shortestRun, pieces * FINISH.runPerPiece))
}

/** Null while playing. `skip` goes straight to the stats card. */
export function useFinish(status: GameStatus, run: number): { phase: FinishPhase | null; skip: () => void } {
  const [phase, setPhase] = useState<FinishPhase | null>(null)
  const solved = status === 'solved'
  // With reduced motion there is no light: only the golden track for a moment.
  if (solved && phase === null) setPhase(reducedMotion() ? 'rest' : 'flash')
  if (!solved && phase !== null) setPhase(null)

  useEffect(() => {
    if (phase === null || phase === 'card') return
    const [next, ms] = {
      flash: ['run', FINISH.flash] as const,
      run: ['card', run - FINISH.overlap] as const,
      rest: ['card', FINISH.rest] as const,
    }[phase]
    const timer = setTimeout(() => setPhase(next), ms)
    return () => clearTimeout(timer)
  }, [phase, run])

  return { phase, skip: useCallback(() => setPhase('card'), []) }
}
