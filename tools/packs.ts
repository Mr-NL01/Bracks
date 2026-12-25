/**
 * Makes the packs with one board size: 25 levels for every size and difficulty (SPEC §6.1).
 *
 *   npm run packs            # takes about 20 minutes
 *
 * Makes more levels than it needs, one process per CPU core, and keeps the ones with the fewest and best spread
 * given pieces. Within a difficulty they get harder. Seeds are fixed, so it always gives the same levels.
 */
import { spawn } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { fileURLToPath } from 'node:url'
import { mark } from '../src/data/released'
import released from '../src/data/released.json'
import { DIFFICULTIES, SQUARE, TALL } from '../src/data/sizePacks'
import { parseSolution, type Level } from '../src/engine/level'
import { packLevel, unpackLevel } from '../src/engine/packed'
import { validateLevel } from '../src/engine/validate'
import { generateLevel } from '../src/generator/generate'
import { boringReason, givenFlaws } from '../src/generator/quality'
import type { Tier } from '../src/solver/techniques'

const NEEDED = 25
/** Good levels to choose the 25 from. */
const CANDIDATES = 40
/** Seeds start after those of the pool, so no level is in both. */
const FIRST_SEED = 1001
const MAX_SEEDS = 5000

function candidates(w: number, h: number, tier: Tier): Level[] {
  const levels: Level[] = []
  for (let i = FIRST_SEED; i < FIRST_SEED + MAX_SEEDS && levels.length < CANDIDATES; i++) {
    const seed = tier * 10_000 + i
    const level = generateLevel(w, h, seed, { logic: tier })?.level
    if (level?.difficulty?.tier !== tier || boringReason(level)) continue
    const check = validateLevel(level)
    if (!check.ok) throw new Error(`${level.id}: ${check.errors.join('; ')}`)
    levels.push({ ...level, id: `${w}x${h}-${seed}` })
  }
  return levels
}

/** The same for a level and all its mirrored and turned versions. */
function shape(l: Level): string {
  let grid = parseSolution(l.solution, l.w, l.h).map((row) => row.map((p) => (p ? '#' : '.')))
  const forms: string[] = []
  for (let turn = 0; turn < 4; turn++) {
    forms.push(grid.map((row) => row.join('')).join('/'), grid.map((row) => [...row].reverse().join('')).join('/'))
    grid = grid[0]!.map((_, c) => grid.map((row) => row[c]!).reverse())
  }
  return forms.sort()[0]!
}

function run(job: string): Promise<Level[]> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [...process.execArgv, fileURLToPath(import.meta.url), '--job', job], {
      stdio: ['ignore', 'pipe', 'inherit'],
    })
    let text = ''
    child.stdout.on('data', (d) => (text += d))
    child.on('error', reject)
    child.on('close', (code) => (code === 0 ? resolve(JSON.parse(text) as Level[]) : reject(new Error(`${job} failed`))))
  })
}

async function main() {
  const sizes = [...SQUARE, ...TALL].map(([w, h]) => `${w}x${h}`)
  const jobs = sizes.flatMap((size) => DIFFICULTIES.map((_, i) => `${size}x${i + 1}`))
  const results = new Map<string, Level[]>()
  // The slowest first: hard and big.
  const cost = (job: string) => job.split('x').map(Number).reduce((a, b) => a * b)
  const queue = [...jobs].sort((a, b) => cost(b) - cost(a))
  await Promise.all(
    Array.from({ length: availableParallelism() }, async () => {
      for (let job = queue.shift(); job; job = queue.shift()) {
        results.set(job, await run(job))
        console.error(`${job} done, ${queue.length} to go`)
      }
    }),
  )

  const levels = fileURLToPath(new URL('../src/data/levels.json', import.meta.url))
  const shapes = new Set((JSON.parse(readFileSync(levels, 'utf8')) as Level[]).map(shape))
  const packs: Record<string, string[]> = {}
  console.error('\nsize-tier   givens   score')
  for (const job of jobs) {
    const chosen = results
      .get(job)!
      .filter((l) => !shapes.has(shape(l)) && shapes.add(shape(l)))
      .sort((a, b) => givenFlaws(a) - givenFlaws(b))
      .slice(0, NEEDED)
      .sort((a, b) => a.difficulty!.score - b.difficulty!.score)
    if (chosen.length < NEEDED) throw new Error(`Only ${chosen.length} good levels for ${job}`)
    const [w, h] = job.split('x')
    ;(packs[`${w}x${h}`] ??= []).push(...chosen.map(packLevel))
    const givens = chosen.map((l) => l.givens.length)
    console.error(
      job.replace(/x(\d)$/, ' t$1').padEnd(12) + `${Math.min(...givens)}-${Math.max(...givens)}`.padEnd(9) +
        `${chosen[0]!.difficulty!.score}-${chosen.at(-1)!.difficulty!.score}`,
    )
  }
  // Players keep stars and games by level: what is released stays as it is.
  for (const [w, h] of [...SQUARE, ...TALL]) {
    const locked = (released as Record<string, string[]>)[`${w}x${h}`] ?? []
    const now = packs[`${w}x${h}`]!.map((line) => mark(unpackLevel(w, h, line)))
    if (locked.some((m, i) => now[i] !== m)) throw new Error(`This would change ${w}x${h} levels that are released already.`)
  }
  writeFileSync(fileURLToPath(new URL('../src/data/packs.json', import.meta.url)), `${JSON.stringify(packs, null, 1)}\n`)
}

const at = process.argv.indexOf('--job')
if (at > 0) {
  const [w, h, tier] = process.argv[at + 1]!.split('x').map(Number) as [number, number, Tier]
  process.stdout.write(JSON.stringify(candidates(w, h, tier)))
} else {
  await main()
}
