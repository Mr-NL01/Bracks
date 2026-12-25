/**
 * Makes the daily puzzles (SPEC §6.5): one for every date, of the kind that belongs to its day of the week.
 *
 *   npm run daily                      # fills in the dates that are missing, up to the last one there is
 *   npm run daily -- --to 2028-12-31   # adds a year; the dates that are there stay as they are
 *   npm run daily -- --again           # makes all dates again, except the released ones and the next few weeks
 *
 * The kinds are recipes in src/data/dailyKinds.ts. Makes more levels than it needs, one process per CPU core, and
 * keeps the ones with the best given pieces that don't look like any other level in the game. Seeds are fixed,
 * so it always gives the same levels.
 */
import { spawn } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import { fileURLToPath } from 'node:url'
import { DAILY } from '../src/data/config'
import { DAILY_WEEK } from '../src/data/dailyKinds'
import { levelAt, PACKS } from '../src/data/levels'
import released from '../src/data/released.json'
import { addDays, dayOf, daysBetween, weekday, type Day } from '../src/engine/calendar'
import type { Level } from '../src/engine/level'
import { packLevel, unpackLevel } from '../src/engine/packed'
import { createRng, shuffle } from '../src/engine/random'
import { validateLevel } from '../src/engine/validate'
import { makeDaily } from '../src/generator/daily'
import { givenFlaws } from '../src/generator/quality'
import { likeness, shape } from '../src/generator/shape'

const FILE = fileURLToPath(new URL('../src/data/daily.json', import.meta.url))
/** Good levels to choose from, for every one that is needed. */
const CHOICE = 2.5
/** Every kind and size has its own seeds, far from those of all other levels. */
const SEEDS = { kind: 10_000_000, size: 1_000_000, part: 10_000 }
/** The work for one kind and size is done in this many parts, side by side. */
const PARTS = 4

/** The first good levels of kind `k` and size `s`, from this seed on. */
function candidates(k: number, s: number, from: number, count: number): Level[] {
  const kind = DAILY_WEEK[k]!
  const size = kind.sizes[s]!
  const levels: Level[] = []
  for (let seed = from; seed < from + SEEDS.part && levels.length < count; seed++) {
    const level = makeDaily(kind, size, seed)
    if (!level) continue
    const check = validateLevel(level)
    if (!check.ok) throw new Error(`${seed}: ${check.errors.join('; ')}`)
    levels.push({ ...level, id: `${size.join('x')}-${seed}` })
  }
  return levels
}

function run(job: number[]): Promise<Level[]> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [...process.execArgv, fileURLToPath(import.meta.url), '--job', job.join(' ')], { stdio: ['ignore', 'pipe', 'inherit'] })
    let text = ''
    child.stdout.on('data', (d) => (text += d))
    child.on('error', reject)
    child.on('close', (code) => (code === 0 ? resolve(JSON.parse(text) as Level[]) : reject(new Error(`job ${job.join(' ')} failed`))))
  })
}

/** What is saved for one date: kind, size and level. */
const line = (kind: string, level: Level) => `${kind} ${level.w}x${level.h} ${packLevel(level)}`
function read(text: string): Level {
  const [, size = '', ...rest] = text.split(' ')
  const [w, h] = size.split('x').map(Number) as [number, number]
  return unpackLevel(w, h, rest.join(' '))
}

async function main() {
  const option = (name: string) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : undefined)
  const all = existsSync(FILE) ? (JSON.parse(readFileSync(FILE, 'utf8')) as Record<Day, string>) : {}
  const locked = (released as Record<string, string[]>).daily ?? []
  const fixed = new Set(locked.map((mark) => mark.slice(0, mark.indexOf(' '))))
  // Once the game is out, somebody may have played everything up to today, and not have the new version right away.
  const played = locked.length > 0 ? addDays(dayOf(new Date()), DAILY.keepDays) : ''
  const kept = Object.fromEntries(Object.entries(all).filter(([day]) => !process.argv.includes('--again') || fixed.has(day) || day <= played))
  const last = option('--to') ?? Object.keys(all).sort().at(-1) ?? DAILY.first
  const missing = daysBetween(DAILY.first, last).filter((day) => !kept[day])

  // The dates of every kind and size; the sizes of a kind take turns, week by week.
  const groups = DAILY_WEEK.flatMap((kind, k) => {
    const days = missing.filter((day) => weekday(day) === k)
    return kind.sizes.map((size, s) => ({ kind, k, size, s, days: days.filter((_, i) => i % kind.sizes.length === s) }))
  }).filter(({ days }) => days.length > 0)

  const seedOf = (level: Level) => level.seed ?? 0
  const others = [...PACKS.flatMap((pack) => pack.ids.map((_, i) => levelAt({ pack, number: i + 1 }))), ...Object.values(kept).map(read)]
  const results = new Map<(typeof groups)[number], Level[]>()
  const queue = groups.flatMap((group) => {
    const { k, s, days } = group
    const start = SEEDS.kind * (k + 1) + SEEDS.size * s
    // Further than the ones from an earlier time.
    const used = others.map(seedOf).filter((seed) => seed >= start && seed < start + SEEDS.size)
    const from = used.length > 0 ? (Math.floor(Math.max(...used) / SEEDS.part) + 1) * SEEDS.part : start
    return Array.from({ length: PARTS }, (_, part) => ({ group, job: [k, s, from + part * SEEDS.part, Math.ceil((days.length * CHOICE) / PARTS)] }))
  })
  await Promise.all(
    Array.from({ length: availableParallelism() }, async () => {
      for (let next = queue.shift(); next; next = queue.shift()) {
        const { group, job } = next
        const levels = await run(job)
        results.set(group, [...(results.get(group) ?? []), ...levels])
        console.error(`${group.kind.name} ${group.size.join('x')}: ${levels.length} levels, ${queue.length} parts to go`)
      }
    }),
  )

  const shapes = new Set(others.map(shape))
  const made: Record<Day, string> = { ...kept }
  console.error('\nkind          size    of    givens  score     most alike')
  for (const group of groups) {
    const chosen: Level[] = []
    let closest = 0
    for (const level of results.get(group)!.sort((a, b) => givenFlaws(a) - givenFlaws(b) || seedOf(a) - seedOf(b))) {
      if (chosen.length === group.days.length) break
      if (shapes.has(shape(level))) continue
      const alike = Math.max(0, ...others.map((other) => likeness(level, other)))
      if (alike > DAILY.mostAlike) continue
      closest = Math.max(closest, alike)
      shapes.add(shape(level))
      others.push(level)
      chosen.push(level)
    }
    if (chosen.length < group.days.length) throw new Error(`Only ${chosen.length} good levels of ${group.days.length} for ${group.kind.name}`)
    const givens = chosen.map((l) => l.givens.length)
    const scores = chosen.map((l) => l.difficulty!.score)
    console.error(
      group.kind.name.padEnd(14) + group.size.join('x').padEnd(8) + `${chosen.length}/${results.get(group)!.length}`.padEnd(8) +
        `${Math.min(...givens)}-${Math.max(...givens)}`.padEnd(8) + `${Math.min(...scores)}-${Math.max(...scores)}`.padEnd(10) + closest.toFixed(2),
    )
    // Not the best ones first.
    shuffle(createRng(group.k * 10 + group.s), chosen)
    group.days.forEach((day, i) => (made[day] = line(group.kind.key, chosen[i]!)))
  }
  writeFileSync(FILE, `${JSON.stringify(Object.fromEntries(Object.entries(made).sort(([a], [b]) => (a < b ? -1 : 1))), null, 1)}\n`)
  console.error(`\n${missing.length} dates made, ${Object.keys(made).length} in total, up to ${last}`)
}

const at = process.argv.indexOf('--job')
if (at > 0) {
  const [k, s, from, count] = process.argv[at + 1]!.split(' ').map(Number) as [number, number, number, number]
  process.stdout.write(JSON.stringify(candidates(k, s, from, count)))
} else {
  await main()
}
