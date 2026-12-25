import { describe, expect, it } from 'vitest'
import { parseSolution, type Level } from '../engine/level'
import { validateLevel } from '../engine/validate'
import { boringReason } from '../generator/quality'
import { countSolutions } from '../solver/exact'
import { solveByRules } from '../solver/rules'
import type { Tier } from '../solver/techniques'
import { addressOf, idAt, JOURNEY, LEVEL_COUNT, levelAt, numbersOn, PACKS, PAGE_SIZE, placeOf, sizeAt, type Pack } from './levels'

const levelsOf = (pack: Pack) => pack.ids.map((_, i) => levelAt({ pack, number: i + 1 }))
const sizePacks = PACKS.filter((p) => p !== JOURNEY)

it('has the Journey and ten sizes, each with 100 levels on four pages', () => {
  expect(PACKS.map((p) => p.name)).toEqual(['Journey', '8×8', '9×9', '10×10', '11×11', '12×12', '8×12', '10×12', '10×14', '12×14', '12×16'])
  for (const pack of PACKS) expect(pack.ids, pack.name).toHaveLength(pack.pages.length * PAGE_SIZE)
  expect(LEVEL_COUNT).toBe(1100)
})

it('finds every level by its id, and an address for it', () => {
  expect(new Set(PACKS.flatMap((p) => p.ids)).size).toBe(LEVEL_COUNT)
  for (const pack of PACKS) {
    for (const place of pack.ids.map((_, i) => ({ pack, number: i + 1 }))) {
      const level = levelAt(place)
      expect(level.id).toBe(idAt(place))
      expect(placeOf(level.id)).toEqual(place)
      expect(sizeAt(place)).toEqual([level.w, level.h])
      expect(levelAt(place)).toBe(level)
    }
  }
  expect(PACKS.slice(0, 2).map((pack) => addressOf({ pack, number: 37 }))).toEqual(['/level/37', '/level/8x8/37'])
  expect(placeOf('endless-1')).toBeUndefined()
})

it('has no level twice, also not mirrored or turned', () => {
  const shape = (l: Level) => {
    let grid = parseSolution(l.solution, l.w, l.h).map((row) => row.map((p) => (p ? '#' : '.')))
    const forms: string[] = []
    for (let turn = 0; turn < 4; turn++) {
      forms.push(grid.map((row) => row.join('')).join('/'), grid.map((row) => [...row].reverse().join('')).join('/'))
      grid = grid[0]!.map((_, c) => grid.map((row) => row[c]!).reverse())
    }
    return forms.sort()[0]
  }
  expect(new Set(PACKS.flatMap(levelsOf).map(shape)).size).toBe(LEVEL_COUNT)
})

// A test per page, so a slow computer stays within the time of one test.
describe.each(sizePacks.map((pack) => ({ name: pack.name, pack })))('$name', ({ pack }) => {
  it.each(pack.pages.map((name, page) => ({ name, page })))('$name: fair levels of that difficulty, from easier to harder', { timeout: 60_000 }, ({ page }) => {
    const levels = numbersOn(page).map((number) => levelAt({ pack, number }))
    const tier = (page + 1) as Tier
    const scores = levels.map((level, i) => {
      expect(validateLevel(level).errors, level.id).toEqual([])
      expect(boringReason(level), level.id).toBeNull()
      // Solving by rules alone also proves there is exactly one solution.
      const { solved, difficulty } = solveByRules(level, tier)
      expect(solved, level.id).toBe(true)
      expect(difficulty!.tier, level.id).toBe(tier)
      // A few are checked by the other solver, which works in a different way.
      if (i % 12 === 0) expect(countSolutions(level, { limit: 2 }).count, level.id).toBe(1)
      return difficulty!.score
    })
    expect(scores).toEqual([...scores].sort((a, b) => a - b))
  })
})
