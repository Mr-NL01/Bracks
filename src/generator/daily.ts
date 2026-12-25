import type { DailyKind, Range } from '../data/dailyKinds'
import { parseSolution, type Level } from '../engine/level'
import { routeCells } from '../engine/route'
import { DEFAULT_KNOBS, generateLevel } from './generate'

/** Fewer different numbers than this around the board is dull. */
const MIN_CLUES = 4

const within = (value: number, [least, most]: Range = [-Infinity, Infinity]) => value >= least && value <= most

/** The most cells that the track goes straight on. */
function longestStraight(level: Level): number {
  let longest = 0
  let run = 0
  let before: string | null = null
  for (const { piece } of routeCells(level)) {
    const straight = piece === 'H' || piece === 'V'
    run = !straight ? 0 : piece === before ? run + 1 : 1
    before = piece
    longest = Math.max(longest, run)
  }
  return longest
}

/** Why a level doesn't fit its kind; null if it does. */
export function dailyProblem(level: Level, kind: DailyKind): string | null {
  const { w, h, difficulty, givens, rows, cols } = level
  const pieces = parseSolution(level.solution, w, h).flat().filter((p) => p !== null)
  const turns = pieces.filter((p) => p !== 'H' && p !== 'V').length
  if (!kind.sizes.some((size) => size[0] === w && size[1] === h)) return 'size'
  if (difficulty?.tier !== kind.tier || !within(difficulty.score, kind.score)) return 'difficulty'
  if (!within(givens.length, kind.givens)) return 'given pieces'
  if (!within(pieces.length / (w * h), kind.track)) return 'track on the board'
  if (!within(turns / pieces.length, kind.turns)) return 'turns'
  if (kind.straight && longestStraight(level) < kind.straight) return 'straights'
  const clues = [...rows, ...cols]
  if (new Set(clues).size < MIN_CLUES) return 'clues too similar'
  if (clues.filter((n) => n === 0).length > DEFAULT_KNOBS.maxEmptyLines) return 'too many empty lines'
  return null
}

/** A level of this kind; null if this seed gives none. */
export function makeDaily(kind: DailyKind, [w, h]: [number, number], seed: number): Level | null {
  const level = generateLevel(w, h, seed, { logic: kind.tier, maxRoutes: 6, ...kind.knobs })?.level
  return level && dailyProblem(level, kind) === null ? level : null
}
