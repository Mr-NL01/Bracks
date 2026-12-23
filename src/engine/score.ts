import { COMBO_MS, COMBO_WORDS, POINTS } from '../data/config'
import type { Board } from './board'
import { trackCells } from './check'

export const MAX_COMBO = COMBO_WORDS.length + 1

/** Points and combo (SPEC §4.5). */
export interface Score {
  points: number
  /** 0 = no combo running, 1 = first correct move, 2 and up = combo. */
  combo: number
  best: number
}

export interface Scorer {
  readonly score: Score
  /** Gives points for every new track cell. `move` says which cells belong to one move. */
  award(board: Board, move: number, now: number): void
  /** A mistake ends the combo. */
  miss(): void
}

export function createScorer(start: Board): Scorer {
  const seen = new Set(trackCells(start))
  let score: Score = { points: 0, combo: 0, best: 0 }
  let last: { move: number; time: number } | null = null
  return {
    get score() {
      return score
    },
    award(board, move, now) {
      const found = trackCells(board).filter((cell) => !seen.has(cell))
      if (found.length === 0) return
      found.forEach((cell) => seen.add(cell))
      let { combo } = score
      if (last?.move !== move) combo = last && now - last.time <= COMBO_MS ? Math.min(MAX_COMBO, combo + 1) : 1
      last = { move, time: now }
      score = { points: score.points + found.length * POINTS * combo, combo, best: Math.max(score.best, combo) }
    },
    miss() {
      last = null
      score = { ...score, combo: 0 }
    },
  }
}
