/**
 * Picks the 100 levels of the game from the pool, following the curve of SPEC §6.1.
 *
 *   npm run levels
 *
 * A first selection, so the level grid has something to show (PLAN step 12): approved levels first,
 * then the easiest of their tier. The final choice is made by hand in step 17.
 */
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import picks from '../src/data/picks.json'
import raw from '../src/data/pool.json'
import type { Level } from '../src/engine/level'

/** Size, number of levels, and their tiers, repeated. A lower tier now and then is a breather. */
const CURVE: [size: string, count: number, tiers: number[]][] = [
  ['8x8', 10, [1]],
  ['9x9', 8, [1]],
  ['10x10', 7, [1]],
  ['10x10', 8, [2, 1, 2]],
  ['10x12', 9, [1, 2, 2]],
  ['11x11', 8, [2, 2, 1]],
  ['12x12', 13, [2, 3]],
  ['12x14', 12, [2, 3, 2]],
  ['12x14', 10, [3, 3, 2, 3, 4]],
  ['12x16', 15, [3, 3, 2, 3, 4]],
]

const votes: Record<string, { vote: string } | undefined> = picks
const approved = (l: Level) => votes[l.id]?.vote === 'approved'
const pool = (raw as Level[]).toSorted(
  (a, b) => Number(approved(b)) - Number(approved(a)) || a.difficulty!.score - b.difficulty!.score,
)

const levels = CURVE.flatMap(([size, count, tiers]) =>
  Array.from({ length: count }, (_, i) => {
    const tier = tiers[i % tiers.length]
    const at = pool.findIndex((l) => `${l.w}x${l.h}` === size && l.difficulty!.tier === tier)
    if (at < 0) throw new Error(`The pool has no ${size} level of tier ${tier} left`)
    return pool.splice(at, 1)[0]!
  }),
)

const out = fileURLToPath(new URL('../src/data/levels.json', import.meta.url))
writeFileSync(out, `[\n${levels.map((l) => JSON.stringify(l)).join(',\n')}\n]\n`)
console.log(`${levels.length} levels written to ${out}`)
