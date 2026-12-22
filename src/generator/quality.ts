import type { Level } from '../engine/level'
import { parseSolution } from '../engine/level'
import { MAX_GIVEN_SHARE, MIN_CLUE_VARIETY, MIN_TRACK_TO_LAY, MIN_TURN_SHARE } from '../data/config'
import { DEFAULT_ROUTE_KNOBS } from './route'

/** Why a level is too boring for the pool (SPEC §7.2 step 6), or null if it's fine. */
export function boringReason(level: Level): string | null {
  const pieces = parseSolution(level.solution, level.w, level.h).flat().filter((p) => p !== null)
  const turns = pieces.filter((p) => p !== 'H' && p !== 'V').length
  if (turns / pieces.length < MIN_TURN_SHARE) return 'too few turns'
  const clues = [...level.rows, ...level.cols]
  if (new Set(clues).size < MIN_CLUE_VARIETY) return 'clues too similar'
  if (clues.filter((n) => n === 0).length > DEFAULT_ROUTE_KNOBS.maxEmptyLines) return 'too many empty lines'
  if (level.givens.length / (level.w * level.h) > MAX_GIVEN_SHARE) return 'too many givens'
  if ((pieces.length - level.givens.length) / (level.w * level.h) < MIN_TRACK_TO_LAY) return 'too little track left to lay'
  return null
}
