import { describe, expect, it } from 'vitest'
import { validateLevel } from '../engine/validate'
import { countSolutions } from '../solver/exact'
import { generateLevel } from './generate'

describe('generateLevel', () => {
  for (const [w, h, seeds] of [
    [8, 8, 5],
    [10, 12, 2],
  ] as const) {
    it(`makes valid levels with exactly one solution on ${w}×${h}`, () => {
      for (let seed = 1; seed <= seeds; seed++) {
        const res = generateLevel(w, h, seed)
        expect(res, `seed ${seed}`).not.toBeNull()
        const { level } = res!
        expect(validateLevel(level).errors).toEqual([])
        expect(countSolutions(level, { limit: 2 }).count).toBe(1)
        expect(level.seed).toBe(seed)
      }
    })
  }

  it('is repeatable: same seed and knobs, same level', () => {
    expect(generateLevel(8, 8, 11)!.level).toEqual(generateLevel(8, 8, 11)!.level)
  })

  it('keeps extra givens when asked (easier levels)', () => {
    const plain = generateLevel(8, 8, 4)!.level
    const easy = generateLevel(8, 8, 4, { extraGivens: 3 })!.level
    expect(easy.givens.length).toBe(plain.givens.length + 3)
    expect(countSolutions(easy).count).toBe(1)
  })

  it('needs more givens without the look-ahead', () => {
    let withLook = 0
    let without = 0
    for (let seed = 1; seed <= 5; seed++) {
      withLook += generateLevel(8, 8, seed)!.level.givens.length
      without += generateLevel(8, 8, seed, { lookAhead: false })!.level.givens.length
    }
    expect(without).toBeGreaterThanOrEqual(withLook)
  })
})
