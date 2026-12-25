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

/** The biggest group of given pieces that touch each other, as a share of all given pieces: 1 is one big heap. */
export function clump({ givens }: Level): number {
  if (givens.length === 0) return 0
  const left = new Set(givens)
  let biggest = 0
  for (const start of givens) {
    if (!left.delete(start)) continue
    const group = [start]
    for (const a of group) {
      for (const b of left) {
        if (Math.abs(a.r - b.r) <= 1 && Math.abs(a.c - b.c) <= 1) {
          left.delete(b)
          group.push(b)
        }
      }
    }
    biggest = Math.max(biggest, group.length)
  }
  // One piece on its own is not a group.
  return biggest === 1 ? 0 : biggest / givens.length
}

/** How much the given pieces are all on one side of the board: 0 is even, 1 is everything in one half. */
export function lopsided({ w, h, givens }: Level): number {
  // With a few pieces that says nothing: the board is open anyway.
  if (givens.length < 5) return 0
  const down = givens.filter((g) => g.r >= h / 2).length + givens.filter((g) => g.r === (h - 1) / 2).length / 2
  const right = givens.filter((g) => g.c >= w / 2).length + givens.filter((g) => g.c === (w - 1) / 2).length / 2
  const most = Math.max(down, right, givens.length - down, givens.length - right)
  return (2 * most) / givens.length - 1
}

/** What counts against a level when there are several to choose from: many given pieces, or all in one place. */
export function givenFlaws(level: Level): number {
  return 2 * (level.givens.length / (level.w * level.h)) + 0.3 * clump(level) + 0.35 * lopsided(level)
}
