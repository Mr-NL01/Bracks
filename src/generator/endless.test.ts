import { describe, expect, it } from 'vitest'
import { ENDLESS } from '../data/config'
import { parseSolution } from '../engine/level'
import { boardFromLevel } from '../engine/setup'
import { validateLevel } from '../engine/validate'
import { countSolutions } from '../solver/exact'
import { findHint } from '../solver/hint'
import { DEFAULT_ENDLESS, makeEndless, readSettings, settingsKey, type EndlessSettings } from './endless'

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
    ['no look-ahead', { ...small, lookAhead: false }],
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
      expect(level.difficulty!.tier).toBeLessThanOrEqual(settings.lookAhead ? 4 : 3)
    }
  })

  it('can be solved with Smart Hints alone', () => {
    const level = makeEndless(DEFAULT_ENDLESS, 7)!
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
  expect(readSettings({ ...small, coverage: 90, lookAhead: 'yes' })).toEqual(small)
  expect(settingsKey(small)).not.toBe(settingsKey(DEFAULT_ENDLESS))
})
