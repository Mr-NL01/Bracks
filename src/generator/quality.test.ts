import { describe, expect, it } from 'vitest'
import type { Given, Level } from '../engine/level'
import { clump, lopsided } from './quality'

const at = (...cells: [number, number][]) =>
  ({ w: 8, h: 9, givens: cells.map(([r, c]): Given => ({ r, c, p: 'H' })) }) as Level

describe('how the given pieces are spread', () => {
  it('sees pieces that touch, also at a corner', () => {
    expect(clump(at())).toBe(0)
    expect(clump(at([0, 0], [2, 2], [4, 4]))).toBe(0)
    expect(clump(at([0, 0], [1, 1], [2, 1], [8, 7]))).toBe(0.75)
  })

  it('sees when they are all on one side', () => {
    expect(lopsided(at([0, 0], [0, 7], [1, 3], [2, 6], [3, 1]))).toBe(1)
    expect(lopsided(at([0, 0], [0, 7], [8, 0], [8, 7], [4, 3], [4, 4]))).toBe(0)
    expect(lopsided(at([0, 0], [0, 1]))).toBe(0)
  })
})
