/**
 * Level generator CLI (PLAN step 3).
 *
 *   npm run gen -- --size 12x16 --count 10 --seed 1 [--out levels.json]
 *
 * Knobs: --coverage 0.4-0.55  --straightness 0.35  --max-straight 5  --extra-givens 0  --no-look-ahead
 * --tier 1|2|3|4 makes levels that need only human techniques up to that tier.
 * Prints a table of stats; writes the levels as JSON to --out (or nothing).
 */
import { writeFileSync } from 'node:fs'
import { generateLevel, type GenerateKnobs } from '../src/generator/generate'
import { countSolutions } from '../src/solver/exact'
import { validateLevel } from '../src/engine/validate'
import type { Level } from '../src/engine/level'
import type { Tier } from '../src/solver/techniques'

function arg(name: string, fallback?: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`)
  return i >= 0 ? process.argv[i + 1] : fallback
}

const [w, h] = (arg('size', '8x8') ?? '8x8').split('x').map(Number) as [number, number]
const count = Number(arg('count', '10'))
const seed0 = Number(arg('seed', '1'))
const knobs: Partial<GenerateKnobs> = {}
const cov = arg('coverage')
if (cov) knobs.coverage = cov.split('-').map(Number) as [number, number]
if (arg('straightness')) knobs.straightness = Number(arg('straightness'))
if (arg('max-straight')) knobs.maxStraight = Number(arg('max-straight'))
if (arg('extra-givens')) knobs.extraGivens = Number(arg('extra-givens'))
if (process.argv.includes('--no-look-ahead')) knobs.lookAhead = false
const tier = arg('tier')
if (tier && !/^[1-4]$/.test(tier)) throw new Error('--tier must be 1, 2, 3 or 4')
if (tier) knobs.logic = Number(tier) as Tier

const levels: Level[] = []
const times: number[] = []
console.error(`seed   ms      givens  cells  turns  routes  solver-calls  tier  score`)
for (let i = 0; i < count; i++) {
  const seed = seed0 + i
  const res = generateLevel(w, h, seed, knobs)
  if (!res) {
    console.error(`${String(seed).padEnd(6)} failed`)
    continue
  }
  const { level, stats } = res
  const check = validateLevel(level)
  const unique = countSolutions(level).count === 1
  if (!check.ok || !unique) throw new Error(`seed ${seed}: invalid level: ${check.errors.join('; ')} unique=${unique}`)
  levels.push(level)
  times.push(stats.ms)
  console.error(
    [seed, stats.ms, level.givens.length, check.trackCells, stats.turns, stats.routesTried, stats.solverCalls, level.difficulty?.tier ?? '-', level.difficulty?.score ?? '-']
      .map((v, j) => String(v).padEnd([7, 8, 8, 7, 7, 8, 14, 6, 0][j]!))
      .join(''),
  )
}
if (times.length) {
  const sorted = [...times].sort((a, b) => a - b)
  console.error(
    `\n${levels.length}/${count} levels · ${w}x${h} · median ${sorted[sorted.length >> 1]} ms · max ${sorted[sorted.length - 1]} ms`,
  )
}
const out = arg('out')
if (out) writeFileSync(out, JSON.stringify(levels, null, 2) + '\n')
