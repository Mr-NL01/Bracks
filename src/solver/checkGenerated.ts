import { expect, it } from 'vitest'
import { trackSides } from '../engine/board'
import { parseSolution } from '../engine/level'
import { pieceSides } from '../engine/pieces'
import { generateLevel } from '../generator/generate'
import { countSolutions } from './exact'
import { solveByRules } from './rules'
import type { Tier } from './techniques'

/** On generated levels: every step of the rule solver is true, and the level has one solution. */
export function checkGenerated(w: number, h: number, seeds: number[], tiers: Tier[]) {
  for (const tier of tiers) {
    for (const seed of seeds) {
      it(`${w}×${h}, tier ${tier}, seed ${seed}`, { timeout: 30_000 }, () => {
        const { level } = generateLevel(w, h, seed, { logic: tier })!
        const truth = parseSolution(level.solution, w, h)
        const res = solveByRules(level, tier)
        expect(res.solved).toBe(true)
        expect(level.difficulty!.tier).toBeLessThanOrEqual(tier)
        for (const step of res.steps) {
          expect(step.changes.length).toBeGreaterThan(0)
          for (const ch of step.changes) {
            const piece = truth[ch.r]![ch.c]
            if (ch.kind === 'x') expect(piece, step.text).toBeNull()
            else if (ch.kind === 'track') expect(piece, step.text).toBeTruthy()
            else expect(piece && pieceSides(piece), step.text).toContain(ch.side)
          }
        }
        truth.forEach((row, r) =>
          row.forEach((p, c) => expect(trackSides(res.board, r, c).sort()).toEqual(p ? [...pieceSides(p)].sort() : [])),
        )
        expect(countSolutions(level, { limit: 2 }).count).toBe(1)
      })
    }
  }
}
