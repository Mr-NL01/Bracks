import { describe, expect, it } from 'vitest'
import { MOTION } from '../data/config'
import { createBoard, type Board } from '../engine/board'
import { connect } from '../engine/game'
import type { Side } from '../engine/pieces'
import { growth } from './growth'

/** Lays track from a cell, one step per letter. */
function lay(b: Board, r: number, c: number, moves: string): Board {
  for (const side of moves as Iterable<Side>) {
    b = connect(b, { r, c }, side)!
    r += side === 'S' ? 1 : side === 'N' ? -1 : 0
    c += side === 'E' ? 1 : side === 'W' ? -1 : 0
  }
  return b
}
const half = MOTION.draw / 2
const empty = createBoard(5, 5)

describe('growth of new track', () => {
  it('draws a swipe from where it started to the finger', () => {
    const grown = growth(empty, lay(empty, 0, 0, 'EE'), { r: 0, c: 2 })
    expect([...grown]).toEqual([
      // From the middle of the first cell to its edge; a loose end is shaped from the edge inwards.
      [0, { reverse: true, start: 0, delay: 0, ms: half }],
      // A piece is shaped from its first side, here west.
      [1, { reverse: false, start: 0, delay: half, ms: 2 * half }],
      [2, { reverse: false, start: 0, delay: 3 * half, ms: half }],
    ])
  })

  it('draws the same track the other way when the finger went the other way', () => {
    const grown = growth(empty, lay(empty, 0, 2, 'WW'), { r: 0, c: 0 })
    expect([...grown.keys()]).toEqual([2, 1, 0])
    expect(grown.get(1)).toMatchObject({ reverse: true, delay: half })
  })

  it('leaves the half that was already there in view', () => {
    const before = lay(empty, 0, 0, 'E')
    const grown = growth(before, lay(before, 0, 1, 'S'), { r: 1, c: 1 })
    expect(grown.has(0)).toBe(false)
    expect(grown.get(1)).toMatchObject({ start: 0.5, delay: 0, ms: half })
    expect(grown.get(6)).toMatchObject({ reverse: false, start: 0, delay: half })
  })

  it('draws a long swipe faster, so it never takes too long', () => {
    const grown = growth(empty, lay(empty, 0, 0, 'EEEESSSSWWWW'), { r: 4, c: 0 })
    const last = grown.get(20)!
    expect(last.delay + last.ms).toBeCloseTo(MOTION.longestDraw)
  })

  it('handles a closed loop, and draws nothing when nothing is new', () => {
    const loop = lay(empty, 1, 1, 'ESWN')
    expect(growth(empty, loop, { r: 1, c: 1 }).size).toBe(4)
    expect(growth(loop, loop, { r: 1, c: 1 }).size).toBe(0)
  })
})
