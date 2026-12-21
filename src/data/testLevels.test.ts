import { describe, expect, it } from 'vitest'
import { parseLevel } from '../engine/level'
import { validateLevel } from '../engine/validate'
import { TEST_LEVELS } from './testLevels'

describe('hand-made test levels', () => {
  it('cover the three sizes 8×8, 10×12 and 12×16', () => {
    expect(TEST_LEVELS.map((l) => `${l.w}x${l.h}`)).toEqual(['8x8', '10x12', '12x16'])
  })

  for (const level of TEST_LEVELS) {
    describe(level.id, () => {
      it('passes the level checker', () => {
        expect(validateLevel(level).errors).toEqual([])
      })
      it('has 35–60 % of cells on the route (SPEC §7.2)', () => {
        const coverage = validateLevel(level).trackCells! / (level.w * level.h)
        expect(coverage).toBeGreaterThanOrEqual(0.35)
        expect(coverage).toBeLessThanOrEqual(0.6)
      })
      it('survives a JSON round trip', () => {
        expect(parseLevel(JSON.parse(JSON.stringify(level)))).toEqual(level)
      })
    })
  }
})
