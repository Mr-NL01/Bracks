/**
 * Picks and orders the 100 levels of the Journey from the pool, along the curve of SPEC §6.1.
 *
 *   npm run levels
 *   npm run levels -- --lock   # at a release: from then on these levels, those of `npm run packs`, and the daily puzzles
 *                              # of `npm run daily` for the coming months, can't change or move
 *
 * Every place in the game asks for a size, a tier and a score. The best fitting level of the pool gets
 * it: approved ones first, and preferably none with many, clumped or lopsided given pieces. To swap a level, reject it in
 * src/data/picks.json (or approve another one), then run `npm run pool` and this again.
 */
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import picks from '../src/data/picks.json'
import { JOURNEY, levelAt, PACKS } from '../src/data/levels'
import raw from '../src/data/pool.json'
import { DAILY } from '../src/data/config'
import { DAILY_DAYS } from '../src/data/daily'
import { dailyMark, mark } from '../src/data/released'
import released from '../src/data/released.json'
import { TUTORIAL_LEVELS } from '../src/data/tutorial'
import { addDays, dayOf } from '../src/engine/calendar'
import type { Level } from '../src/engine/level'
import { clump, givenFlaws, lopsided } from '../src/generator/quality'

interface Block {
  size: string
  count: number
  /** Score of the first and the last level; the ones in between rise evenly. */
  score: [number, number]
  /** Allowed tiers. */
  tiers: number[]
  /** Every fifth level of a pack is a breather: easier than its neighbours. */
  rest?: { tier: number; score: number }
}

const CURVE: Block[] = [
  // Meadow
  { size: '8x8', count: 7, score: [35, 47], tiers: [1] },
  { size: '9x9', count: 8, score: [41, 54], tiers: [1] },
  { size: '10x10', count: 7, score: [48, 80], tiers: [1] },
  // Valley
  { size: '10x10', count: 10, score: [68, 105], tiers: [2], rest: { tier: 1, score: 55 } },
  { size: '10x12', count: 15, score: [100, 162], tiers: [2], rest: { tier: 1, score: 65 } },
  // Harbour
  { size: '12x12', count: 13, score: [130, 225], tiers: [2, 3], rest: { tier: 2, score: 100 } },
  { size: '12x14', count: 12, score: [215, 320], tiers: [3], rest: { tier: 2, score: 140 } },
  // Night
  { size: '12x14', count: 10, score: [300, 420], tiers: [3, 4], rest: { tier: 2, score: 165 } },
  { size: '12x16', count: 15, score: [370, 770], tiers: [3, 4], rest: { tier: 1, score: 90 } },
]
const REST_EVERY = 5
const PACK = 25

/** What counts against a level: in the same unit as a score that is that share off its target. */
const COST = { notApproved: 0.4, lookAhead: 0.3 }

const votes: Record<string, { vote: string } | undefined> = picks
const pool = raw as Level[]
const score = (l: Level) => l.difficulty!.score
const flaws = (l: Level) =>
  (votes[l.id]?.vote === 'approved' ? 0 : COST.notApproved) +
  givenFlaws(l) +
  (l.difficulty!.tier === 4 ? COST.lookAhead : 0) // only a few of these (SPEC §6.1)

const levels = TUTORIAL_LEVELS.map((id) => pool.find((l) => l.id === id)!)
const used = new Set(levels.map((l) => l.id))

for (const { size, count, score: [from, to], tiers, rest } of CURVE) {
  const first = levels.length
  const places = Array.from({ length: count }, (_, i) => {
    const place = ((first + i) % PACK) + 1
    const easy = rest && place % REST_EVERY === 0 && place < PACK
    return easy ? { easy, tiers: [rest.tier], target: rest.score } : { easy: false, tiers, target: from + ((to - from) * i) / (count - 1) }
  })
  const cost = (l: Level, target: number) => Math.abs(Math.log(score(l) / target)) + flaws(l)
  const fits = (l: Level, allowed: number[]) => !used.has(l.id) && `${l.w}x${l.h}` === size && allowed.includes(l.difficulty!.tier)
  const chosen = places.map(({ tiers: allowed, target }) => {
    const best = pool.filter((l) => fits(l, allowed)).sort((a, b) => cost(a, target) - cost(b, target))[0]
    if (!best) throw new Error(`The pool has no ${size} level of tier ${allowed} left`)
    used.add(best.id)
    return best
  })
  // Everything except the breathers in order of score, so it never gets easier within a size.
  const climb = chosen.filter((_, i) => !places[i]!.easy).sort((a, b) => score(a) - score(b))
  levels.push(...chosen.map((l, i) => (places[i]!.easy ? l : climb.shift()!)))
}

// Players keep stars and games by level: what is released stays as it is, and new levels come after it.
const locks: Record<string, string[]> = released
const locked = locks[JOURNEY.key] ?? []
if (locked.some((m, i) => mark(levels[i]!) !== m)) {
  throw new Error('This would change levels that are released already. Add new ones after them instead.')
}

const out = fileURLToPath(new URL('../src/data/levels.json', import.meta.url))
writeFileSync(out, `[\n${levels.map((l) => JSON.stringify(l)).join(',\n')}\n]\n`)
if (process.argv.includes('--lock')) {
  // The packs per size too: those are made by `npm run packs`.
  const marks = PACKS.map((pack) => [pack.key, (pack === JOURNEY ? levels : pack.ids.map((_, i) => levelAt({ pack, number: i + 1 }))).map(mark)])
  // Later daily puzzles can still change in a next version: nobody has played those yet.
  const until = addDays(dayOf(new Date()), DAILY.lockDays)
  marks.push(['daily', DAILY_DAYS.filter((day) => day <= until || locks.daily?.some((m) => m.startsWith(day))).map(dailyMark)])
  writeFileSync(fileURLToPath(new URL('../src/data/released.json', import.meta.url)), `${JSON.stringify(Object.fromEntries(marks), null, 1)}\n`)
}
levels.forEach((l, i) => {
  if (i % PACK === 0) console.log('')
  console.log(
    `${i + 1}`.padEnd(5) + l.id.padEnd(14) + `tier ${l.difficulty!.tier}  score ${score(l)}`.padEnd(20) +
      `givens ${l.givens.length}`.padEnd(11) + `clump ${clump(l).toFixed(2)}  lopsided ${lopsided(l).toFixed(2)}  ${votes[l.id]?.vote ?? ''}`,
  )
})
console.log(`\n${levels.length} levels written to ${out}`)
