import { expect, it } from 'vitest'
import { LEVELS, PACKS, PACK_SIZE, packOf } from './levels'
import pool from './pool.json'

it('has 100 different levels, all from the checked pool', () => {
  expect(LEVELS).toHaveLength(PACKS.length * PACK_SIZE)
  expect(new Set(LEVELS.map((l) => l.id)).size).toBe(LEVELS.length)
  const checked = new Map(pool.map((l) => [l.id, l]))
  for (const level of LEVELS) expect(level).toEqual(checked.get(level.id))
})

it('gets bigger and harder from pack to pack', () => {
  const average = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length
  const packs = PACKS.map((_, i) => LEVELS.slice(i * PACK_SIZE, (i + 1) * PACK_SIZE))
  const cells = packs.map((p) => average(p.map((l) => l.w * l.h)))
  const tiers = packs.map((p) => average(p.map((l) => l.difficulty!.tier)))
  for (const list of [cells, tiers]) expect(list).toEqual([...list].sort((a, b) => a - b))
  expect([1, 25, 26, 100].map(packOf)).toEqual([1, 1, 2, 4])
})
