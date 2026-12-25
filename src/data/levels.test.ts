import { describe, expect, it } from 'vitest'
import { parseLevel, parseSolution, type Level } from '../engine/level'
import { boardFromLevel } from '../engine/setup'
import { validateLevel } from '../engine/validate'
import { countSolutions } from '../solver/exact'
import { findHint } from '../solver/hint'
import { solveByRules } from '../solver/rules'
import type { Tier } from '../solver/techniques'
import { JOURNEY, levelAt, LEVELS, PACKS, PAGE_SIZE } from './levels'
import raw from './levels.json'
import picks from './picks.json'
import pool from './pool.json'
import { mark } from './released'
import released from './released.json'

const votes: Record<string, { vote: string } | undefined> = picks
const packs = JOURNEY.pages.map((name, i) => ({ name, levels: LEVELS.slice(i * PAGE_SIZE, (i + 1) * PAGE_SIZE) }))
const tier = (l: Level) => l.difficulty!.tier
const score = (l: Level) => l.difficulty!.score
const size = (l: Level) => l.w * l.h

it('has 100 different levels, all from the pool and none that were rejected', () => {
  expect(LEVELS).toHaveLength(100)
  expect(new Set(LEVELS.map((l) => l.id)).size).toBe(LEVELS.length)
  expect(new Set(LEVELS.map((l) => l.solution)).size).toBe(LEVELS.length)
  const checked = new Map(pool.map((l) => [l.id, l]))
  for (const level of LEVELS) {
    expect(level).toEqual(checked.get(level.id))
    expect(votes[level.id]?.vote, level.id).not.toBe('rejected')
  }
})

it('never changes or moves a level that is released, because players would lose their progress', () => {
  // Empty until the first release; `npm run levels -- --lock` fills it.
  for (const [key, marks] of Object.entries(released as Record<string, string[]>)) {
    const pack = PACKS.find((p) => p.key === key)!
    expect(marks.map((_, i) => mark(levelAt({ pack, number: i + 1 }))), key).toEqual(marks)
  }
})

it('has no level that is another one mirrored or turned', () => {
  const shapes = LEVELS.map((l) => {
    let grid = parseSolution(l.solution, l.w, l.h).map((row) => row.map((p) => (p ? '#' : '.')))
    const forms: string[] = []
    for (let turn = 0; turn < 4; turn++) {
      forms.push(grid.map((row) => row.join('')).join('/'), grid.map((row) => [...row].reverse().join('')).join('/'))
      grid = grid[0]!.map((_, c) => grid.map((row) => row[c]!).reverse())
    }
    return forms.sort()[0]
  })
  expect(new Set(shapes).size).toBe(LEVELS.length)
})

// Small groups, so a slow computer stays within the time of one test.
for (let from = 1; from <= LEVELS.length; from += 10) {
  it(`levels ${from} to ${from + 9} are fair: valid, one solution, no guessing`, { timeout: 30_000 }, () => {
    for (const level of raw.slice(from - 1, from + 9).map((l) => parseLevel(l))) {
      expect(validateLevel(level).errors, level.id).toEqual([])
      // Two solvers that work in different ways have to agree.
      expect(countSolutions(level, { limit: 2 }).count, level.id).toBe(1)
      const solved = solveByRules(level, tier(level) as Tier)
      expect(solved.solved, level.id).toBe(true)
      expect(solved.difficulty, level.id).toEqual(level.difficulty)
      expect(findHint(level, boardFromLevel(level)), level.id).not.toBeNull()
    }
  })
}

describe('the climb (SPEC §6.1)', () => {
  const allowed = [[1], [1, 2], [2, 3], [1, 2, 3, 4]]
  it.each(packs.map((p, i) => ({ ...p, i })))('$name rises, with a breather every fifth level', ({ levels, i }) => {
    for (const level of levels) expect(allowed[i], level.id).toContain(tier(level))
    // Boards only get bigger.
    expect(levels.map(size)).toEqual(levels.map(size).sort((a, b) => a - b))
    const breather = (n: number) => i > 0 && n % 5 === 0 && n < PAGE_SIZE
    const climb = levels.filter((_, at) => !breather(at + 1))
    climb.forEach((level, at) => {
      const before = climb[at - 1]
      if (!before) return
      // A bigger board may start a bit easier; never a big step back or up.
      expect(score(level) / score(before), level.id).toBeGreaterThan(size(level) > size(before) ? 0.8 : 0.99)
      expect(score(level) / score(before), level.id).toBeLessThan(1.35)
    })
    levels.forEach((level, at) => {
      if (breather(at + 1)) expect(score(level), level.id).toBeLessThan(score(levels[at - 1]!))
    })
    // The last level of a pack is the hardest.
    expect(score(levels.at(-1)!)).toBe(Math.max(...levels.map(score)))
  })

  it('gets bigger and harder from pack to pack, with only a few levels that need thinking ahead', () => {
    const average = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length
    for (const of of [size, score]) {
      const list = packs.map((p) => average(p.levels.map(of)))
      expect(list).toEqual([...list].sort((a, b) => a - b))
    }
    expect(LEVELS.filter((l) => tier(l) === 4).length).toBeLessThanOrEqual(8)
  })
})
