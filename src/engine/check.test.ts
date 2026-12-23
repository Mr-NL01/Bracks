import { describe, expect, it } from 'vitest'
import { cellView } from './board'
import { clueStates, createCheck } from './check'
import { createClock, formatTime } from './clock'
import { connect, markTrack, toggleX } from './game'
import { levelFromPath } from './level'
import { createScorer, MAX_COMBO } from './score'
import { boardFromLevel } from './setup'

// Row 0: straight through from left to right, the rest is empty.
const level = levelFromPath({
  id: 'line',
  w: 4,
  h: 3,
  entry: { r: 0, c: 0, side: 'W' },
  moves: 'EEE',
  exitSide: 'E',
  givenCells: [[0, 1]],
})
const start = boardFromLevel(level)
const solved = boardFromLevel(level, { solved: true })

describe('check', () => {
  const check = createCheck(level)

  it('knows the right track and the empty cells', () => {
    expect(check.edge({ r: 0, c: 0 }, 'E')).toBe(true)
    expect(check.edge({ r: 0, c: 0 }, 'S')).toBe(false)
    expect(check.track({ r: 0, c: 3 })).toBe(true)
    expect(check.track({ r: 1, c: 0 })).toBe(false)
  })

  it('is solved once the route is laid, with or without X', () => {
    expect(check.solved(start)).toBe(false)
    expect(check.solved(solved)).toBe(true)
  })

  it('measures progress from the start of the level', () => {
    expect(check.progress(start)).toBe(0)
    // One connection is missing here; levels that are partly done are tested with the samples.
    expect(check.progress(connect(start, { r: 0, c: 2 }, 'E')!)).toBe(1)
    // An X says nothing: it may be wrong.
    expect(check.progress(toggleX(start, { r: 2, c: 2 })!)).toBe(0)
    expect(check.progress(solved)).toBe(1)
  })
})

describe('clues', () => {
  it('are done with exactly enough track, and over with too much', () => {
    // Cells 0 to 2 have track from the given piece; the exit is in cell 3.
    expect(clueStates(level, start).rows).toEqual(['done', 'done', 'done'])
    const over = markTrack(start, { r: 1, c: 2 })!
    expect(cellView(over, 1, 2).kind).toBe('unknownTrack')
    expect(clueStates(level, over).rows).toEqual(['done', 'over', 'done'])
    expect(clueStates(level, over).cols).toEqual(['done', 'done', 'over', 'done'])
  })
})

describe('score', () => {
  const cells = [0, 1, 2, 3].map((c) => ({ r: 2, c }))

  it('counts every fact once, also after undo', () => {
    const s = createScorer(start)
    s.award(start, 0, 0)
    expect(s.score.points).toBe(0)
    const found = markTrack(start, cells[0]!)!
    s.award(found, 0, 0)
    s.award(start, 1, 10_000)
    s.award(found, 2, 20_000)
    expect(s.score.points).toBe(5)
  })

  it('gives nothing for an X, because it may be wrong', () => {
    const s = createScorer(start)
    s.award(toggleX(start, cells[0]!)!, 0, 0)
    expect(s.score).toEqual({ points: 0, combo: 0, best: 0 })
  })

  it('builds a combo with quick moves, up to a limit, and a mistake ends it', () => {
    const s = createScorer(start)
    let board = start
    cells.slice(0, 3).forEach((cell, i) => {
      board = markTrack(board, cell)!
      s.award(board, i, i * 1000)
    })
    expect(s.score).toEqual({ points: 5 + 10 + 15, combo: 3, best: 3 })
    s.miss()
    s.award(markTrack(board, cells[3]!)!, 4, 3000)
    expect(s.score).toEqual({ points: 35, combo: 1, best: 3 })
    expect(MAX_COMBO).toBe(7)
  })

  it('counts one slide as one move', () => {
    const s = createScorer(start)
    let board = start
    cells.forEach((cell, i) => {
      board = markTrack(board, cell)!
      s.award(board, 0, i * 100)
    })
    expect(s.score).toEqual({ points: 20, combo: 1, best: 1 })
  })

  it('starts a new combo after a pause', () => {
    const s = createScorer(start)
    const one = markTrack(start, cells[0]!)!
    s.award(one, 0, 0)
    s.award(markTrack(one, cells[1]!)!, 1, 2600)
    expect(s.score.combo).toBe(1)
  })
})

describe('clock', () => {
  it('only counts while it runs', () => {
    const c = createClock()
    expect(c.elapsed(500)).toBe(0)
    c.run(1000)
    c.run(1500)
    c.pause(3000)
    c.pause(4000)
    expect(c.elapsed(9000)).toBe(2000)
    c.run(10_000)
    expect(c.elapsed(10_500)).toBe(2500)
  })

  it('writes the time like a stopwatch', () => {
    expect([0, 7_900, 754_000, 3_723_000].map(formatTime)).toEqual(['0:00', '0:07', '12:34', '1:02:03'])
  })
})
