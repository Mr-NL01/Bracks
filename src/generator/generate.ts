import { levelFromPath, parseSolution, type Given, type Level, type SolutionGrid } from '../engine/level'
import { createRng, shuffle, type Rng } from '../engine/random'
import { deduce } from '../solver/exact'
import { isDecided, solveByRules } from '../solver/rules'
import type { Tier } from '../solver/techniques'
import type { Puzzle } from '../solver/types'
import { DEFAULT_ROUTE_KNOBS, makeRoute, type RouteKnobs } from './route'

/** Knobs for the whole generator. */
export interface GenerateKnobs extends RouteKnobs {
  /** Extra givens kept on purpose after minimising (easier levels). */
  extraGivens: number
  /**
   * Which logic must be able to solve the level: human techniques up to this tier
   * (rule solver, SPEC §7.4), or 'all' for everything the exact solver can deduce.
   */
  logic: Tier | 'all'
  /** With logic 'all': also use the short look-ahead (T12), for fewer givens and harder levels. */
  lookAhead: boolean
  /** How many routes to try before giving up. */
  maxRoutes: number
}

export const DEFAULT_KNOBS: GenerateKnobs = {
  ...DEFAULT_ROUTE_KNOBS,
  extraGivens: 0,
  logic: 'all',
  lookAhead: true,
  maxRoutes: 20,
}

export interface GenerateStats {
  ms: number
  routesTried: number
  solverCalls: number
  givensBeforeMinimising: number
  turns: number
}

export interface GenerateResult {
  level: Level
  stats: GenerateStats
}

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now())

/**
 * Generates one level with exactly one solution (SPEC §7.2 steps 1–4):
 * make a route, add givens until logic alone solves it (which also proves the
 * solution is unique), then remove every given that logic can do without.
 * Returns null if no route worked within `maxRoutes` tries.
 */
export function generateLevel(
  w: number,
  h: number,
  seed: number,
  knobs: Partial<GenerateKnobs> = {},
): GenerateResult | null {
  const k: GenerateKnobs = { ...DEFAULT_KNOBS, ...knobs }
  const rng = createRng(seed)
  const start = now()
  const stats: GenerateStats = { ms: 0, routesTried: 0, solverCalls: 0, givensBeforeMinimising: 0, turns: 0 }

  const solve: Solve = (level, givens) => {
    stats.solverCalls++
    const puzzle = { ...level, givens }
    return k.logic === 'all' ? deduce(puzzle, { probe: k.lookAhead }) : deduceByRules(puzzle, k.logic)
  }

  for (let attempt = 0; attempt < k.maxRoutes; attempt++) {
    stats.routesTried++
    const route = makeRoute(rng, w, h, k)
    if (!route) continue
    const level = levelFromPath({
      id: `gen-${w}x${h}-${seed}`,
      w,
      h,
      entry: route.entry,
      moves: route.moves,
      exitSide: route.exitSide,
    })
    const truth = parseSolution(level.solution, w, h)
    const givens = addGivensUntilUnique(rng, level, truth, solve)
    if (!givens) continue
    stats.givensBeforeMinimising = givens.length
    const minimal = removeUnneededGivens(rng, level, givens, solve)
    const final = addExtraGivens(rng, truth, minimal, k.extraGivens)
    stats.turns = route.turns
    const made: Level = { ...level, givens: sortGivens(final), seed }
    const { difficulty } = solveByRules(made)
    if (difficulty) made.difficulty = difficulty
    stats.ms = Math.round(now() - start)
    return { level: made, stats }
  }
  stats.ms = Math.round(now() - start)
  return null
}

type Solve = (level: Level, givens: Given[]) => ReturnType<typeof deduce>

/** The rule solver's result in the same shape as `deduce`. */
function deduceByRules(p: Puzzle, tier: Tier): ReturnType<typeof deduce> {
  const { solved, impossible, board } = solveByRules(p, tier)
  const decided = Array.from({ length: p.h }, (_, r) => Array.from({ length: p.w }, (_, c) => isDecided(board, r, c)))
  return { solved, impossible, decided }
}

/** Adds true pieces where logic is stuck, until logic solves the whole level. */
function addGivensUntilUnique(rng: Rng, level: Level, truth: SolutionGrid, solve: Solve): Given[] | null {
  const givens: Given[] = []
  const taken = new Set<string>()
  for (let guard = 0; guard < level.w * level.h; guard++) {
    const res = solve(level, givens)
    if (res.impossible) throw new Error(`${level.id}: the real route is not a solution`)
    if (res.solved) return givens
    // Prefer an undecided cell that has track; else a track cell next to an undecided cell.
    const undecidedTrack: [number, number][] = []
    const nearUndecided: [number, number][] = []
    truth.forEach((row, r) =>
      row.forEach((p, c) => {
        if (!p || taken.has(`${r},${c}`)) return
        if (!res.decided[r]![c]) undecidedTrack.push([r, c])
        else if ([[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].some(([a, b]) => res.decided[a!]?.[b!] === false)) {
          nearUndecided.push([r, c])
        }
      }),
    )
    const pool = undecidedTrack.length ? undecidedTrack : nearUndecided
    if (!pool.length) return null
    const [r, c] = pool[Math.floor(rng() * pool.length)]!
    taken.add(`${r},${c}`)
    givens.push({ r, c, p: truth[r]![c]! })
  }
  return null
}

/** Removes every given that logic can do without. */
function removeUnneededGivens(rng: Rng, level: Level, givens: Given[], solve: Solve): Given[] {
  const kept = [...givens]
  for (const g of shuffle(rng, [...givens])) {
    const without = kept.filter((x) => x !== g)
    if (solve(level, without).solved) kept.splice(kept.indexOf(g), 1)
  }
  return kept
}

function addExtraGivens(rng: Rng, truth: SolutionGrid, givens: Given[], extra: number): Given[] {
  if (extra <= 0) return givens
  const taken = new Set(givens.map((g) => `${g.r},${g.c}`))
  const candidates: Given[] = []
  truth.forEach((row, r) =>
    row.forEach((p, c) => {
      if (p && !taken.has(`${r},${c}`)) candidates.push({ r, c, p })
    }),
  )
  return [...givens, ...shuffle(rng, candidates).slice(0, extra)]
}

function sortGivens(givens: Given[]): Given[] {
  return [...givens].sort((a, b) => a.r - b.r || a.c - b.c)
}
