import { describe, expect, it } from 'vitest'
import { createRng, randInt, shuffle } from './random'

describe('seeded random', () => {
  it('gives the same sequence for the same seed', () => {
    const a = createRng(42)
    const b = createRng(42)
    expect(Array.from({ length: 5 }, a)).toEqual(Array.from({ length: 5 }, b))
  })
  it('gives different sequences for different seeds', () => {
    expect(createRng(1)()).not.toBe(createRng(2)())
  })
  it('stays in range', () => {
    const rng = createRng(7)
    for (let i = 0; i < 1000; i++) {
      const x = randInt(rng, 3, 5)
      expect(x).toBeGreaterThanOrEqual(3)
      expect(x).toBeLessThanOrEqual(5)
    }
  })
  it('shuffles without losing items', () => {
    expect(shuffle(createRng(3), [1, 2, 3, 4, 5]).sort()).toEqual([1, 2, 3, 4, 5])
  })
})
