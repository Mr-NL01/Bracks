import { describe, expect, it } from 'vitest'
import { daysBetween, weekday } from '../engine/calendar'
import { validateLevel } from '../engine/validate'
import { dailyProblem } from '../generator/daily'
import { likeness, shape } from '../generator/shape'
import { countSolutions } from '../solver/exact'
import { solveByRules } from '../solver/rules'
import { DAILY } from './config'
import { DAILY_DAYS, dailyLevel, dailyOn, FIRST_DAY, LAST_DAY } from './daily'
import { DAILY_WEEK, kindOf } from './dailyKinds'
import { LEVEL_COUNT, levelAt, PACKS } from './levels'
import { dailyMark } from './released'
import released from './released.json'

const all = DAILY_DAYS.map((day) => dailyOn(day)!)

it('has a puzzle for every date from 1 December 2026 to the end of 2027, or further', () => {
  expect(FIRST_DAY).toBe(DAILY.first)
  expect(LAST_DAY >= '2027-12-31').toBe(true)
  expect(DAILY_DAYS).toEqual(daysBetween(FIRST_DAY, LAST_DAY))
  expect(all.every(Boolean)).toBe(true)
  expect(dailyOn('2026-11-30')).toBeUndefined()
  expect(dailyOn('nonsense')).toBeUndefined()
})

it('gives every day of the week its own kind, harder towards Sunday, and never bigger than 10×12', () => {
  expect(new Set(DAILY_WEEK.map((kind) => kind.key)).size).toBe(7)
  expect(kindOf('blank')!.name).toBe('Blank map')
  for (const { day, kind, w, h } of all) {
    expect(kind, day).toBe(DAILY_WEEK[weekday(day)])
    expect(w * h, day).toBeLessThanOrEqual(120)
  }
  const scores = DAILY_WEEK.map((kind) => kind.score[0] + kind.score[1])
  expect(scores).toEqual([...scores].sort((a, b) => a - b))
})

it('has no puzzle twice, nor one of the other levels, also not mirrored or turned', () => {
  const others = PACKS.flatMap((pack) => pack.ids.map((_, i) => levelAt({ pack, number: i + 1 })))
  const levels = all.map(dailyLevel)
  expect(new Set([...others, ...levels].map(shape)).size).toBe(LEVEL_COUNT + all.length)
  // Unfinished games are kept by id.
  expect(new Set([...others, ...levels].map((l) => l.id)).size).toBe(LEVEL_COUNT + all.length)
})

it('never changes a puzzle that is released', () => {
  const marks = (released as Record<string, string[]>).daily ?? []
  for (const mark of marks) expect(dailyMark(mark.split(' ')[0]!)).toBe(mark)
})

// A test per kind, so a slow computer stays within the time of one test.
describe.each(DAILY_WEEK)('$name', (kind) => {
  const levels = all.filter((daily) => daily.kind === kind).map((daily) => dailyLevel(daily))

  it('is fair, and fits its recipe', { timeout: 60_000 }, () => {
    for (const [i, level] of levels.entries()) {
      expect(validateLevel(level).errors, level.id).toEqual([])
      // Solving by rules alone also proves there is exactly one solution, and that Smart Hints can explain every step.
      const { solved, difficulty } = solveByRules(level, kind.tier)
      expect(solved, level.id).toBe(true)
      expect(dailyProblem({ ...level, difficulty: difficulty! }, kind), level.id).toBeNull()
      if (i % 12 === 0) expect(countSolutions(level, { limit: 2 }).count, level.id).toBe(1)
    }
  })

  it('never looks much like another one', { timeout: 60_000 }, () => {
    for (const [i, a] of levels.entries()) {
      for (const b of levels.slice(i + 1)) expect(likeness(a, b), `${a.id} and ${b.id}`).toBeLessThanOrEqual(DAILY.mostAlike)
    }
  })
})
