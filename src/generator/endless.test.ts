import { describe, expect, it } from 'vitest'
import { ENDLESS } from '../data/config'
import { DIFFICULTIES } from '../data/sizePacks'
import { parseSolution } from '../engine/level'
import { boardFromLevel } from '../engine/setup'
import { validateLevel } from '../engine/validate'
import { countSolutions } from '../solver/exact'
import { findHint } from '../solver/hint'
import type { Tier } from '../solver/techniques'
import { DEFAULT_ENDLESS, isAdvanced, makeEndless, readSettings, settingsKey, type EndlessSettings } from './endless'
import { boringReason } from './quality'

const { ranges } = ENDLESS
const ends = (pick: 'min' | 'max') => ({
  coverage: ranges.coverage[pick],
  straightness: ranges.straightness[pick],
  maxStraight: ranges.maxStraight[pick],
  extraGivens: ranges.extraGivens[pick],
})
const small = { ...DEFAULT_ENDLESS, w: 8, h: 8 }

/** Longest straight stretch, counted like the generator does: with the corner cells at both ends. */
function longestStraight(solution: string, w: number, h: number): number {
  const grid = parseSolution(solution, w, h)
  const runs = (lines: (string | null)[][], piece: string) =>
    lines.flatMap((line) => line.map((p) => (p === piece ? piece : ' ')).join('').split(/ +/).map((s) => s.length))
  const columns = Array.from({ length: w }, (_, c) => grid.map((row) => row[c]!))
  return Math.max(...runs(grid, 'H'), ...runs(columns, 'V'))
}

describe('makeEndless', () => {
  const cases: [string, EndlessSettings][] = [
    ['the defaults', DEFAULT_ENDLESS],
    ['everything low', { ...small, ...ends('min') }],
    ['everything high', { ...small, ...ends('max') }],
    ['long straights that may not be long', { ...small, straightness: ranges.straightness.max, maxStraight: ranges.maxStraight.min, coverage: ranges.coverage.max }],
  ]
  it.each(cases)('makes fair levels that follow the settings: %s', (_, settings) => {
    for (const seed of [1, 1000]) {
      const level = makeEndless(settings, seed)!
      expect(validateLevel(level).errors).toEqual([])
      expect(countSolutions(level, { limit: 2 }).count).toBe(1)
      expect([level.w, level.h]).toEqual([settings.w, settings.h])
      const track = level.rows.reduce((a, b) => a + b, 0) / (level.w * level.h)
      expect(track).toBeGreaterThanOrEqual(settings.coverage / 100 - 0.01)
      expect(track).toBeLessThanOrEqual((settings.coverage + ENDLESS.coverageWidth) / 100 + 0.01)
      expect(longestStraight(level.solution, level.w, level.h)).toBeLessThanOrEqual(settings.maxStraight)
      expect(level.difficulty!.tier).toBeLessThanOrEqual(settings.difficulty)
    }
  })

  it.each(DIFFICULTIES.map((name, i) => [name, (i + 1) as Tier] as const))('makes levels that are really %s, and not dull', (_, difficulty) => {
    for (const [w, h] of [[8, 8], [9, 9], [8, 12]] as const) {
      const level = makeEndless({ ...DEFAULT_ENDLESS, w, h, difficulty }, 500)!
      expect(level.difficulty!.tier).toBe(difficulty)
      expect(boringReason(level)).toBeNull()
    }
  })

  it('can be solved with Smart Hints alone, also on Expert', () => {
    const level = makeEndless({ ...DEFAULT_ENDLESS, difficulty: 4 }, 7)!
    let board = boardFromLevel(level)
    for (let i = 0; i < 200; i++) {
      const hint = findHint(level, board)
      if (!hint) break
      expect(hint.title).not.toBe('A tricky one')
      board = hint.result
    }
    expect(findHint(level, board)).toBeNull()
  })
})

it('replaces settings that make no sense, and tells settings apart', () => {
  expect(readSettings(null)).toEqual(DEFAULT_ENDLESS)
  expect(readSettings({ ...small, coverage: 90, difficulty: 5 })).toEqual(small)
  // From before there was a difficulty, and a size that Endless doesn't have.
  expect(readSettings({ w: 12, h: 16, coverage: 45, lookAhead: true })).toEqual({ ...DEFAULT_ENDLESS, w: 12, h: 16, coverage: 45 })
  expect(readSettings({ w: 8, h: 9 })).toEqual(DEFAULT_ENDLESS)
  expect(settingsKey(small)).not.toBe(settingsKey(DEFAULT_ENDLESS))
  expect(settingsKey({ ...small, difficulty: 2 })).not.toBe(settingsKey(small))
  expect(isAdvanced({ ...small, difficulty: 2 })).toBe(false)
  expect(isAdvanced({ ...small, maxStraight: 4 })).toBe(true)
})
