import { describe, expect, it } from 'vitest'
import { levelFromPath, parseSolution, type Level } from '../engine/level'
import { createRng } from '../engine/random'
import { makeRoute, DEFAULT_ROUTE_KNOBS } from '../generator/route'
import { countSolutions, deduce } from './exact'
import { countSolutionsByPath } from './pathSearch'

// 3×3, route W→ along the top, down the right, out the bottom:  H H SW / . . V / . . V
const corner = levelFromPath({ id: 'corner', w: 3, h: 3, entry: { r: 0, c: 0, side: 'W' }, moves: 'EESS', exitSide: 'S' })

function randomPuzzles(w: number, h: number, seeds: number): Level[] {
  const out: Level[] = []
  for (let seed = 1; seed <= seeds; seed++) {
    const route = makeRoute(createRng(seed), w, h, DEFAULT_ROUTE_KNOBS)
    if (route) out.push(levelFromPath({ id: `r${seed}`, w, h, ...route }))
  }
  return out
}

describe('countSolutions', () => {
  it('finds the single solution of a fully forced puzzle', () => {
    const res = countSolutions(corner)
    expect(res.count).toBe(1)
    expect(res.solutions[0]).toEqual(parseSolution(corner.solution, 3, 3))
  })

  it('finds no solution when clues are impossible', () => {
    expect(countSolutions({ ...corner, rows: [3, 1, 2] }).count).toBe(0)
    expect(countSolutions({ ...corner, rows: [3, 1, 0], cols: [1, 1, 2] }).count).toBe(0)
  })

  it('stops at the limit', () => {
    // 4×4 with only an entrance and exit: many routes fit row/column counts of a snake
    const open = levelFromPath({ id: 'o', w: 4, h: 4, entry: { r: 0, c: 0, side: 'W' }, moves: 'EEESWWWSEEESWWW', exitSide: 'W' })
    const res = countSolutions({ ...open, rows: [4, 4, 4, 4], cols: [4, 4, 4, 4] }, { limit: 2 })
    expect(res.count).toBeLessThanOrEqual(2)
  })

  it('reports when the search budget runs out', () => {
    const [p] = randomPuzzles(10, 10, 1)
    const res = countSolutions(p!, { maxNodes: 1, probe: false, limit: 1000 })
    expect(res.aborted || res.count >= 1).toBe(true)
  })

  it('agrees with the simple route-walking solver on random small puzzles', () => {
    for (const [w, h] of [
      [5, 5],
      [6, 6],
      [7, 6],
    ] as const) {
      for (const p of randomPuzzles(w, h, 12)) {
        const a = countSolutions(p, { limit: 4 })
        const b = countSolutionsByPath(p, { limit: 4 })
        expect(a.count, `${w}x${h} ${p.id}`).toBe(b.count)
        expect(a.count).toBeGreaterThanOrEqual(1) // the route itself is a solution
      }
    }
  })

  it('agrees with and without look-ahead', () => {
    for (const p of randomPuzzles(7, 7, 8)) {
      expect(countSolutions(p, { limit: 3, probe: false }).count).toBe(countSolutions(p, { limit: 3 }).count)
    }
  })
})

describe('deduce', () => {
  it('solves a forced puzzle by logic alone', () => {
    const res = deduce(corner)
    expect(res.solved).toBe(true)
    expect(res.decided.flat().every(Boolean)).toBe(true)
  })

  it('only claims "solved" for puzzles with exactly one solution', () => {
    for (const p of randomPuzzles(6, 6, 20)) {
      if (deduce(p).solved) expect(countSolutions(p, { limit: 2 }).count).toBe(1)
    }
  })

  it('flags impossible puzzles', () => {
    expect(deduce({ ...corner, rows: [3, 1, 0], cols: [1, 1, 2] }).impossible).toBe(true)
  })
})
