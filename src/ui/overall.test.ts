import { beforeEach, expect, it } from 'vitest'
import { LEVELS, PACKS } from '../data/levels'
import { overall, playTime } from './overall'
import { getSave, recordResult, reloadSave } from './save'

beforeEach(() => {
  localStorage.clear()
  reloadSave()
})

it('averages the best times per board size, small to big', () => {
  const small = LEVELS.filter((l) => l.w * l.h === 64).slice(0, 2)
  const big = LEVELS.find((l) => l.w * l.h === 192)!
  const solve = (id: string, time: number, stars: number) => recordResult(id, { time, stars, score: 1, hints: 0, bestCombo: 1 })
  solve(big.id, 600_000, 1)
  solve(small[0]!.id, 60_000, 3)
  solve(small[1]!.id, 90_000, 3)
  solve(small[1]!.id, 70_000, 2)
  // The packs per size count too; a level that is in none does not.
  solve(PACKS.find((p) => p.key === '8x12')!.ids[0]!, 80_000, 1)
  solve('gone', 1000, 3)
  expect(overall(getSave())).toEqual({
    solved: 4,
    stars: 8,
    perfect: 2 / 4,
    sizes: [
      { size: '8×8', solved: 2, averageMs: 65_000 },
      { size: '8×12', solved: 1, averageMs: 80_000 },
      { size: `${big.w}×${big.h}`, solved: 1, averageMs: 600_000 },
    ],
  })
})

it('says how long you played', () => {
  expect([45_000, 60_000, 754_000, 3_600_000, 36_300_000].map(playTime)).toEqual(['45 sec', '1 min', '12 min', '1 h 00 min', '10 h 05 min'])
})
