/**
 * Makes the candidate pool the 100 levels are picked from (PLAN step 5).
 *
 *   npm run pool -- [--per 13] [--out src/data/pool.json]
 *
 * Makes `per` levels for every size and tier, one process per CPU core, and prints statistics.
 * Approved levels (src/data/picks.json) are kept exactly as they are, also when the rules get
 * stricter; rejected ones are left out. Seeds are fixed, so the rest comes out the same every time.
 */
import { spawn } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { fileURLToPath } from 'node:url'
import picks from '../src/data/picks.json'
import type { Level } from '../src/engine/level'
import { validateLevel } from '../src/engine/validate'
import { generateLevel } from '../src/generator/generate'
import { boringReason } from '../src/generator/quality'
import type { Tier } from '../src/solver/techniques'
import { SIZES } from '../src/ui/sizes'

const MAX_SEEDS = 400

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`)
  return i >= 0 ? (process.argv[i + 1] ?? fallback) : fallback
}

const per = Number(arg('per', '13'))
const out = arg('out', 'src/data/pool.json')
const POOL = fileURLToPath(new URL('../src/data/pool.json', import.meta.url))
const votes = new Map(Object.entries(picks).map(([id, p]) => [id, p.vote]))

/** Levels already in the pool that were approved. */
function approvedLevels(): Level[] {
  if (!existsSync(POOL)) return []
  return (JSON.parse(readFileSync(POOL, 'utf8')) as Level[]).filter((l) => votes.get(l.id) === 'approved')
}

/** `per` levels of one size whose hardest technique is exactly `tier`. */
function makeGroup(w: number, h: number, tier: Tier): Level[] {
  const levels = approvedLevels().filter((l) => l.w === w && l.h === h && l.difficulty?.tier === tier)
  for (let i = 1; i <= MAX_SEEDS && levels.length < per; i++) {
    const seed = tier * 10_000 + i // different routes for every tier
    const id = `${w}x${h}-${seed}`
    if (votes.has(id)) continue // approved: already in; rejected: stays out
    const level = generateLevel(w, h, seed, { logic: tier })?.level
    if (level?.difficulty?.tier !== tier || boringReason(level)) continue
    const check = validateLevel(level)
    if (!check.ok) throw new Error(`${level.id}: ${check.errors.join('; ')}`)
    levels.push({ ...level, id }) // stays the same when the pool is made again
  }
  return levels.sort((a, b) => a.difficulty!.score - b.difficulty!.score)
}

function runGroup(job: string): Promise<Level[]> {
  return new Promise((resolve, reject) => {
    const args = [...process.execArgv, fileURLToPath(import.meta.url), '--job', job, '--per', String(per)]
    const child = spawn(process.execPath, args, { stdio: ['ignore', 'pipe', 'inherit'] })
    let text = ''
    child.stdout.on('data', (d) => (text += d))
    child.on('error', reject)
    child.on('close', (code) => (code === 0 ? resolve(JSON.parse(text) as Level[]) : reject(new Error(`${job} failed`))))
  })
}

async function main() {
  const jobs = SIZES.flatMap(([w, h]) => [1, 2, 3, 4].map((t) => `${w}x${h}x${t}`))
  const results = new Map<string, Level[]>()
  const queue = [...jobs].reverse() // biggest boards first
  await Promise.all(
    Array.from({ length: availableParallelism() }, async () => {
      for (let job = queue.shift(); job; job = queue.shift()) results.set(job, await runGroup(job))
    }),
  )
  const pool = jobs.flatMap((j) => results.get(j)!)
  console.error('size-tier   levels  givens     score')
  for (const job of jobs) {
    const levels = results.get(job)!
    const span = (ns: number[]) => (ns.length ? `${Math.min(...ns)}-${Math.max(...ns)}` : '-')
    console.error(
      job.replace(/x(\d)$/, ' t$1').padEnd(12) +
        String(levels.length).padEnd(8) +
        span(levels.map((l) => l.givens.length)).padEnd(11) +
        span(levels.map((l) => l.difficulty!.score)),
    )
  }
  console.error(`\n${pool.length} levels, ${new Set(pool.map((l) => l.solution)).size} different routes`)
  writeFileSync(out, `[\n${pool.map((l) => JSON.stringify(l)).join(',\n')}\n]\n`)
}

const job = arg('job', '')
if (job) {
  const [w, h, tier] = job.split('x').map(Number) as [number, number, Tier]
  process.stdout.write(JSON.stringify(makeGroup(w, h, tier)))
} else {
  await main()
}
