import { describe, expect, it } from 'vitest'
import {
  CellMark,
  EdgeState,
  cellView,
  cloneBoard,
  createBoard,
  edgeId,
  getEdge,
  placePiece,
  setEdge,
  setMark,
  trackSides,
} from './board'

describe('edge model', () => {
  it('gives neighbouring cells the same shared edge', () => {
    const b = createBoard(8, 10)
    expect(edgeId(b, 3, 4, 'E')).toBe(edgeId(b, 3, 5, 'W'))
    expect(edgeId(b, 3, 4, 'S')).toBe(edgeId(b, 4, 4, 'N'))
  })

  it('gives every edge of the grid a distinct id', () => {
    const b = createBoard(9, 12)
    const ids = new Set<number>()
    for (let r = 0; r < b.h; r++) {
      for (let c = 0; c < b.w; c++) {
        for (const s of ['N', 'E', 'S', 'W'] as const) ids.add(edgeId(b, r, c, s))
      }
    }
    // (w+1)*h vertical-line edges + (h+1)*w horizontal-line edges
    expect(ids.size).toBe(10 * 12 + 13 * 9)
    expect(Math.max(...ids)).toBe(b.edges.length - 1)
  })

  it('starts with every edge unknown and no marks', () => {
    const b = createBoard(8, 8)
    expect(b.edges.every((e) => e === EdgeState.Unknown)).toBe(true)
    expect(cellView(b, 2, 2)).toEqual({ kind: 'empty' })
  })

  it('setting an edge is visible from both cells', () => {
    const b = createBoard(8, 8)
    setEdge(b, 2, 2, 'E', EdgeState.Track)
    expect(getEdge(b, 2, 3, 'W')).toBe(EdgeState.Track)
    expect(trackSides(b, 2, 3)).toEqual(['W'])
  })

  it('derives what the player sees from the edges (SPEC §4.1)', () => {
    const b = createBoard(8, 8)
    setMark(b, 0, 0, CellMark.X)
    setMark(b, 0, 1, CellMark.Track)
    setEdge(b, 5, 1, 'N', EdgeState.Track)
    placePiece(b, 3, 3, 'SE')
    expect(cellView(b, 0, 0)).toEqual({ kind: 'x' })
    expect(cellView(b, 0, 1)).toEqual({ kind: 'unknownTrack' })
    expect(cellView(b, 5, 1)).toEqual({ kind: 'stub', side: 'N' })
    expect(cellView(b, 3, 3)).toEqual({ kind: 'piece', piece: 'SE' })
    // neighbours of the SE piece see a stub
    expect(cellView(b, 3, 4)).toEqual({ kind: 'stub', side: 'W' })
    expect(cellView(b, 4, 3)).toEqual({ kind: 'stub', side: 'N' })
  })

  it('marks a cell with more than 2 track edges as invalid', () => {
    const b = createBoard(8, 8)
    placePiece(b, 2, 2, 'H')
    setEdge(b, 2, 2, 'N', EdgeState.Track)
    expect(cellView(b, 2, 2).kind).toBe('invalid')
  })

  it('clones without sharing state', () => {
    const a = createBoard(8, 8)
    const b = cloneBoard(a)
    placePiece(b, 0, 0, 'H')
    expect(trackSides(a, 0, 0)).toEqual([])
  })
})
