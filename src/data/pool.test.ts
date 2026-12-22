import { describe, expect, it } from 'vitest'
import { parseLevel } from '../engine/level'
import { validateLevel } from '../engine/validate'
import { boringReason } from '../generator/quality'
import { solveByRules } from '../solver/rules'
import type { Tier } from '../solver/techniques'
import { SIZES } from '../ui/sizes'
import picks from './picks.json'
import raw from './pool.json'

const votes: Record<string, { vote: string } | undefined> = picks
const pool = raw.map((l) => parseLevel(l))

describe('level pool', () => {
  it('has a good spread: about 400 levels, 10 or more for every size and tier', () => {
    expect(pool.length).toBeGreaterThanOrEqual(400)
    for (const [w, h] of SIZES) {
      for (const tier of [1, 2, 3, 4]) {
        const group = pool.filter((l) => l.w === w && l.h === h && l.difficulty?.tier === tier)
        expect(group.length, `${w}×${h} tier ${tier}`).toBeGreaterThanOrEqual(10)
      }
    }
  })

  it('has no duplicates', () => {
    expect(new Set(pool.map((l) => l.id)).size).toBe(pool.length)
    expect(new Set(pool.map((l) => l.solution)).size).toBe(pool.length)
  })

  it('still holds every approved level, and no rejected ones', () => {
    const ids = new Set(pool.map((l) => l.id))
    const approved = Object.entries(picks).filter(([, p]) => p.vote === 'approved')
    expect(approved.length).toBeGreaterThan(0)
    expect(approved.map(([id]) => id).filter((id) => !ids.has(id))).toEqual([])
    expect(pool.filter((l) => votes[l.id]?.vote === 'rejected').map((l) => l.id)).toEqual([])
  })

  // Solving by rules alone also proves there is exactly one solution.
  for (const [w, h] of SIZES) {
    it(`every ${w}×${h} level is valid, not boring, and solvable at its own tier`, { timeout: 30_000 }, () => {
      for (const level of pool.filter((l) => l.w === w && l.h === h)) {
        expect(validateLevel(level).errors, level.id).toEqual([])
        // Approved by hand beats the filter.
        if (votes[level.id]?.vote !== 'approved') expect(boringReason(level), level.id).toBeNull()
        const res = solveByRules(level, level.difficulty!.tier as Tier)
        expect(res.solved, level.id).toBe(true)
        expect(res.difficulty, level.id).toEqual(level.difficulty)
      }
    })
  }
})
