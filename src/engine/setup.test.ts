import { describe, expect, it } from 'vitest'
import { cellView } from './board'
import { levelFromPath } from './level'
import { boardFromLevel } from './setup'

const level = levelFromPath({
  id: 'b',
  w: 8,
  h: 8,
  entry: { r: 0, c: 0, side: 'N' },
  moves: 'SSSSEEEENNNNEEE',
  exitSide: 'E',
  givenCells: [[4, 2]],
})

describe('boardFromLevel', () => {
  it('starts with entrance, exit and givens only', () => {
    const b = boardFromLevel(level)
    expect(cellView(b, 0, 0)).toEqual({ kind: 'stub', side: 'N' })
    expect(cellView(b, 0, 7)).toEqual({ kind: 'stub', side: 'E' })
    expect(cellView(b, 4, 2)).toEqual({ kind: 'piece', piece: 'H' })
    expect(cellView(b, 4, 1)).toEqual({ kind: 'stub', side: 'E' })
    expect(cellView(b, 2, 4)).toEqual({ kind: 'empty' })
  })
  it('lays every piece when solved', () => {
    const b = boardFromLevel(level, { solved: true })
    expect(cellView(b, 0, 0)).toEqual({ kind: 'piece', piece: 'V' })
    expect(cellView(b, 4, 0)).toEqual({ kind: 'piece', piece: 'NE' })
    expect(cellView(b, 0, 7)).toEqual({ kind: 'piece', piece: 'H' })
    expect(cellView(b, 5, 5)).toEqual({ kind: 'empty' })
  })
})
