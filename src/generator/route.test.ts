import { describe, expect, it } from 'vitest'
import { levelFromPath } from '../engine/level'
import { createRng } from '../engine/random'
import { validateLevel } from '../engine/validate'
import { DEFAULT_ROUTE_KNOBS, makeRoute } from './route'

function longestStraight(moves: string): number {
  let best = 1
  let run = 1
  for (let i = 1; i < moves.length; i++) {
    run = moves[i] === moves[i - 1] ? run + 1 : 1
    best = Math.max(best, run)
  }
  return best
}

describe('makeRoute', () => {
  for (const [w, h] of [
    [8, 8],
    [10, 12],
    [12, 16],
  ] as const) {
    it(`makes valid routes on ${w}×${h} within the knobs`, () => {
      for (let seed = 1; seed <= 10; seed++) {
        const route = makeRoute(createRng(seed), w, h, DEFAULT_ROUTE_KNOBS)
        expect(route, `seed ${seed}`).not.toBeNull()
        const level = levelFromPath({ id: 't', w, h, ...route! })
        expect(validateLevel(level).errors).toEqual([])
        const coverage = route!.length / (w * h)
        expect(coverage).toBeGreaterThanOrEqual(DEFAULT_ROUTE_KNOBS.coverage[0] - 0.01)
        expect(coverage).toBeLessThanOrEqual(DEFAULT_ROUTE_KNOBS.coverage[1] + 0.01)
        // a straight run of k moves covers k+1 cells
        expect(longestStraight(route!.moves) + 1).toBeLessThanOrEqual(DEFAULT_ROUTE_KNOBS.maxStraight + 1)
        const dist = Math.abs(level.entry.r - level.exit.r) + Math.abs(level.entry.c - level.exit.c)
        expect(dist).toBeGreaterThanOrEqual(Math.floor((w + h) / 3))
      }
    })
  }

  it('leaves at most 2 rows and columns together empty', () => {
    for (const [w, h] of [
      [8, 8],
      [12, 16],
    ] as const) {
      for (let seed = 1; seed <= 100; seed++) {
        const route = makeRoute(createRng(seed), w, h, DEFAULT_ROUTE_KNOBS)
        expect(route, `${w}×${h} seed ${seed}`).not.toBeNull()
        const { rows, cols } = levelFromPath({ id: 't', w, h, ...route! })
        expect([...rows, ...cols].filter((n) => n === 0).length).toBeLessThanOrEqual(2)
      }
    }
  })

  it('is repeatable: same seed, same route', () => {
    const a = makeRoute(createRng(9), 10, 10, DEFAULT_ROUTE_KNOBS)
    const b = makeRoute(createRng(9), 10, 10, DEFAULT_ROUTE_KNOBS)
    expect(a).toEqual(b)
  })

  it('makes more turns when straightness is low', () => {
    let low = 0
    let high = 0
    for (let seed = 1; seed <= 10; seed++) {
      low += makeRoute(createRng(seed), 10, 10, { ...DEFAULT_ROUTE_KNOBS, straightness: 0.1, maxStraight: 10 })!.turns
      high += makeRoute(createRng(seed), 10, 10, { ...DEFAULT_ROUTE_KNOBS, straightness: 0.8, maxStraight: 10 })!.turns
    }
    expect(low).toBeGreaterThan(high)
  })
})
