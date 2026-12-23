import { describe, expect, it } from 'vitest'
import type { CellView } from '../engine/board'
import { DELTA, PIECES, pieceSides, type Side } from '../engine/pieces'
import pool from '../data/pool.json'
import type { Level } from '../engine/level'
import { portShape, routeShape, trackShape } from './track'

/** Start and end of every line or arc in a path. */
const ends = (rails: string[]) =>
  rails.map((d) => {
    const v = d.slice(1).split(/[ LA]/).map(Number)
    return [v.slice(0, 2), v.slice(-2)] as [number[], number[]]
  })
/** Halfway between the two rails, at their start and end. */
const middle = (rails: string[]) => {
  const [a, b] = ends(rails) as [[number[], number[]], [number[], number[]]]
  return [0, 1].map((i) => [0, 1].map((xy) => (a[i]![xy]! + b[i]![xy]!) / 2)) as [number[], number[]]
}
const near = (a: number[], b: number[]) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!) < 0.002
const edge = (r: number, c: number, s: Side) => [c + 0.5 + DELTA[s].dc / 2, r + 0.5 + DELTA[s].dr / 2]

describe('track shapes', () => {
  it.each(PIECES)('%s runs from the middle of one side to the other', (piece) => {
    const shape = trackShape({ kind: 'piece', piece }, 2, 3)!
    const [from, to] = middle(shape.rails)
    for (const side of pieceSides(piece)) {
      const e = edge(2, 3, side)
      expect(near(from, e) || near(to, e), side).toBe(true)
    }
  })

  it.each(PIECES)('%s has rails that meet those of a straight piece in the next cell', (piece) => {
    const rails = ends(trackShape({ kind: 'piece', piece }, 2, 3)!.rails).flat()
    for (const side of pieceSides(piece)) {
      const { dr, dc } = DELTA[side]
      const next = ends(trackShape({ kind: 'piece', piece: dr ? 'V' : 'H' }, 2 + dr, 3 + dc)!.rails).flat()
      const shared = rails.filter((p) => next.some((q) => near(p, q)))
      expect(shared, side).toHaveLength(2)
    }
  })

  it('ends a loose end in the middle of the cell', () => {
    const [from, to] = middle(trackShape({ kind: 'stub', side: 'N' }, 0, 0)!.rails)
    expect([from, to]).toEqual([[0.5, 0], [0.5, 0.5]])
  })

  it('draws nothing in cells without connections', () => {
    for (const kind of ['empty', 'x', 'unknownTrack'] as const) expect(trackShape({ kind } as CellView, 0, 0)).toBeNull()
  })

  it('sticks the entrance out of the grid', () => {
    const [from, to] = middle(portShape({ r: 4, c: 0, side: 'W' }).rails)
    expect(from).toEqual([0, 4.5])
    expect(to[0]).toBeLessThan(0)
  })
})

describe('the whole route as one line', () => {
  it('runs through every track cell of every level, from the entrance to the exit', () => {
    for (const level of (pool as Level[]).slice(0, 60)) {
      const { middle, length, cells, points } = routeShape(level)
      expect(cells, level.id).toHaveLength(level.rows.reduce((a, b) => a + b, 0))
      // Where each part of the line ends: the side of the cell it leaves, so always a whole and a half.
      const stops = middle.split(/[MLA]/).slice(2).map((part) => part.trim().split(' ').slice(-2).map(Number))
      expect(stops).toHaveLength(cells.length + 2)
      for (const [x, y] of stops.slice(0, -1)) expect((x! % 1) + (y! % 1)).toBeCloseTo(0.5)
      // The points for the twinkle lie on that line: every fourth one is where a cell begins.
      expect(points).toHaveLength(4 * cells.length + 1)
      for (const [i, [x, y]] of stops.slice(0, -1).entries()) expect(near(points[4 * i]!, [x!, y!])).toBe(true)
      const gaps = points.slice(1).map((p, i) => Math.hypot(p[0] - points[i]![0], p[1] - points[i]![1]))
      expect(Math.min(...gaps)).toBeGreaterThan(0.18)
      expect(Math.max(...gaps)).toBeLessThan(0.26)
      expect(cells.every(({ at }, i) => at > (cells[i - 1]?.at ?? 0) && at < length)).toBe(true)
    }
  })
})
