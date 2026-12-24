import { useEffect, useMemo, useState } from 'react'
import { createGuide, resumeAt } from '../board/guide'
import type { Touch } from '../board/touch'
import { GUIDE } from '../data/config'
import type { TutorialStep } from '../data/tutorial'
import type { Game } from '../engine/game'

export interface Tutorial {
  step: TutorialStep
  /** Just done: a moment to see the result before the next step. */
  done: boolean
  /** Only lets the move of this step through; undefined when there is nothing to do on the board. */
  touch: Touch | undefined
  next: () => void
}

/** Goes through the tutorial of a level step by step; null when there is none (any more). */
export function useTutorial(steps: TutorialStep[] | undefined, game: Game, touch: Touch, onEnd?: () => void): Tutorial | null {
  const [at, setAt] = useState(() => (steps ? resumeAt(game.board, steps) : 0))
  const [done, setDone] = useState(false)
  const step = steps?.[at]
  const guide = useMemo(() => (step?.move ? createGuide(touch, game, step, () => setDone(true)) : undefined), [touch, game, step])

  useEffect(() => {
    if (!done) return
    const timer = setTimeout(() => {
      setDone(false)
      setAt((i) => i + 1)
    }, GUIDE.pause)
    return () => clearTimeout(timer)
  }, [done])

  if (!steps || !step) return null
  const next = () => {
    if (at + 1 < steps.length) setAt(at + 1)
    else onEnd?.()
  }
  return { step, done, touch: done ? undefined : guide, next }
}
