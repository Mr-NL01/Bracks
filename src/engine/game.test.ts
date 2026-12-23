import { describe, expect, it, vi } from 'vitest'
import { cellView, createBoard, placePiece } from './board'
import { connect, createGame, crossOut, hasTrack, markTrack, toggleX } from './game'

const at = (r: number, c: number) => ({ r, c })

describe('moves', () => {
  it('puts an X and takes it away again', () => {
    const start = createBoard(4, 4)
    const x = toggleX(start, at(1, 1))!
    expect(cellView(x, 1, 1).kind).toBe('x')
    expect(cellView(start, 1, 1).kind).toBe('empty')
    expect(cellView(toggleX(x, at(1, 1))!, 1, 1).kind).toBe('empty')
  })

  it('marks an empty or X cell as track, and leaves track alone', () => {
    const start = createBoard(4, 4)
    const marked = markTrack(toggleX(start, at(0, 0))!, at(0, 0))!
    expect(cellView(marked, 0, 0).kind).toBe('unknownTrack')
    expect(toggleX(marked, at(0, 0))).toBeNull()
    expect(markTrack(marked, at(0, 0))).toBeNull()
  })

  it('never puts an X over track or another X', () => {
    const start = createBoard(4, 4)
    placePiece(start, 0, 1, 'V')
    const next = crossOut(start, [at(0, 0), at(0, 1)])
    expect(cellView(next, 0, 0).kind).toBe('x')
    expect(cellView(next, 0, 1).kind).toBe('piece')
    expect(crossOut(next, [at(0, 0), at(0, 1)])).toBe(next)
  })

  it('connects neighbours, but not off the grid, onto an X or through a full piece', () => {
    const start = createBoard(4, 4)
    placePiece(start, 1, 1, 'V')
    expect(connect(start, at(0, 0), 'N')).toBeNull()
    expect(connect(start, at(1, 0), 'E')).toBeNull()
    expect(connect(toggleX(start, at(3, 3))!, at(3, 2), 'E')).toBeNull()
    expect(connect(start, at(1, 1), 'S')).toBe(start)
    const joined = connect(start, at(2, 1), 'E')!
    expect(cellView(joined, 2, 1)).toEqual({ kind: 'piece', piece: 'NE' })
    expect(hasTrack(joined, at(2, 2))).toBe(true)
  })
})

describe('undo', () => {
  it('goes back one action at a time', () => {
    const start = createBoard(4, 4)
    const game = createGame(start)
    const seen = vi.fn()
    game.subscribe(seen)
    expect(game.view().canUndo).toBe(false)
    const one = toggleX(start, at(0, 0))!
    game.commit(one)
    game.commit(toggleX(one, at(1, 1))!)
    expect(seen).toHaveBeenCalledTimes(2)
    game.undo()
    expect(game.board).toBe(one)
    game.undo()
    expect(game.view()).toMatchObject({ board: start, canUndo: false })
    game.undo()
    expect(game.board).toBe(start)
  })

  it('does not count a slide that changed nothing', () => {
    const start = createBoard(4, 4)
    const game = createGame(start)
    game.preview(toggleX(start, at(0, 0))!)
    game.commit(start)
    expect(game.view()).toMatchObject({ board: start, canUndo: false })
  })
})
