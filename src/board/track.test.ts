import { describe, expect, it } from 'vitest'
import type { CellView } from '../engine/board'
import { DELTA, PIECES, pieceSides, type Side } from '../engine/pieces'
import { portShape, trackShape } from './track'

/** Start and end of every line or arc in a path. */
const ends = (d: string) =>
  d
    .split('M')
    .filter(Boolean)
    .map((part) => {
      const v = part.split(/[ LA]/).map(Number)
      return [v.slice(0, 2), v.slice(-2)] as [number[], number[]]
    })
/** Halfway between the two rails, at their start and end. */
const middle = (rails: string) => {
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
