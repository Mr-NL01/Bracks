import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_TUNING, PINCH_GRACE_MS } from '../data/config'
import pool from '../data/pool.json'
import { cellView } from '../engine/board'
import { createGame } from '../engine/game'
import { levelFromPath, parseSolution, type Level } from '../engine/level'
import { DELTA, OPPOSITE, otherSide, type Side } from '../engine/pieces'
import { boardFromLevel } from '../engine/setup'
import { sampleLevels } from '../ui/boardSamples'
import { createTouch } from './touch'

// Row 0 runs from the entrance to the last column, then down and out at the bottom.
const corner = levelFromPath({
  id: 'corner',
  w: 5,
  h: 5,
  entry: { r: 0, c: 0, side: 'W' },
  moves: 'EEEESSSS',
  exitSide: 'S',
})

/** Plays a level with real checking; time is under control of the test. */
function round(level: Level) {
  const start = boardFromLevel(level)
  const game = createGame(start, level, () => Date.now())
  const touch = createTouch(game, () => DEFAULT_TUNING)
  const mid = ([r, c]: [number, number]) => ({ x: c + 0.5, y: r + 0.5 })
  const kind = (r: number, c: number) => cellView(game.view().board, r, c).kind
  return {
    game,
    touch,
    start,
    kind,
    tap(r: number, c: number) {
      touch.down(mid([r, c]), Date.now())
      vi.advanceTimersByTime(40)
      touch.up(Date.now())
    },
    slide(...cells: [number, number][]) {
      cells.forEach((cell, i) => {
        if (i === 0) touch.down(mid(cell), Date.now())
        else touch.move(mid(cell), Date.now())
        vi.advanceTimersByTime(PINCH_GRACE_MS)
      })
      touch.up(Date.now())
    },
  }
}

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

describe('mistakes', () => {
  it('checks a tapped X only when it can no longer become a double tap', () => {
    const g = round(corner)
    g.tap(0, 2)
    expect(g.kind(0, 2)).toBe('x')
    expect(g.game.view().hearts).toBe(3)
    vi.advanceTimersByTime(300)
    expect(g.kind(0, 2)).toBe('empty')
    expect(g.game.view()).toMatchObject({ hearts: 2, mistakes: 1, canUndo: false, missed: { cell: { r: 0, c: 2 } } })
  })

  it('costs nothing to double tap a track cell', () => {
    const g = round(corner)
    g.tap(0, 2)
    vi.advanceTimersByTime(100)
    g.tap(0, 2)
    vi.advanceTimersByTime(1000)
    expect(g.kind(0, 2)).toBe('unknownTrack')
    expect(g.game.view().hearts).toBe(3)
  })

  it('refuses a ? on an empty cell', () => {
    const g = round(corner)
    g.tap(2, 2)
    vi.advanceTimersByTime(100)
    g.tap(2, 2)
    expect(g.kind(2, 2)).toBe('empty')
    expect(g.game.view().hearts).toBe(2)
  })

  it('takes back a tap that is not checked yet for free', () => {
    const g = round(corner)
    g.tap(0, 2)
    expect(g.game.view().canUndo).toBe(true)
    g.touch.undo()
    vi.advanceTimersByTime(1000)
    expect(g.game.view()).toMatchObject({ board: g.start, hearts: 3, canUndo: false })
  })

  it('checks a waiting X at once when the next tap is somewhere else', () => {
    const g = round(corner)
    g.tap(0, 2)
    g.tap(2, 2)
    expect(g.game.view().hearts).toBe(2)
    vi.advanceTimersByTime(300)
    expect([g.kind(0, 2), g.kind(2, 2)]).toEqual(['empty', 'x'])
  })

  it('stops a track slide at the first wrong step and keeps the rest', () => {
    const g = round(corner)
    g.slide([0, 0], [0, 2], [3, 2], [3, 4])
    expect([0, 1, 2, 3].map((c) => g.kind(0, c))).toEqual(['piece', 'piece', 'stub', 'empty'])
    expect(g.kind(1, 2)).toBe('empty')
    expect(g.game.view()).toMatchObject({ hearts: 2, mistakes: 1, missed: { cell: { r: 1, c: 2 } } })
    g.game.undo()
    expect(g.game.board).toBe(g.start)
  })

  it('stops an X slide at the first track cell', () => {
    const g = round(corner)
    g.slide([1, 0], [1, 4])
    expect([0, 1, 2, 3, 4].map((c) => g.kind(1, c))).toEqual(['x', 'x', 'x', 'x', 'empty'])
    expect(g.game.view().hearts).toBe(2)
    const other = round(corner)
    other.slide([0, 2], [2, 2])
    expect(other.game.view().board).toBe(other.start)
    expect(other.game.view().hearts).toBe(2)
  })

  it('never costs a heart for a pinch', () => {
    const g = round(corner)
    g.touch.down({ x: 2.5, y: 0.5 }, Date.now())
    g.touch.move({ x: 2.5, y: 2.5 }, Date.now() + 40)
    g.touch.pinch()
    vi.advanceTimersByTime(1000)
    expect(g.game.view()).toMatchObject({ board: g.start, hearts: 3 })
  })
})

describe('out of hearts', () => {
  const lost = () => {
    const g = round(corner)
    g.tap(2, 2)
    for (let i = 0; i < 3; i++) {
      vi.advanceTimersByTime(1000)
      g.tap(0, 2)
    }
    vi.advanceTimersByTime(1000)
    return g
  }

  it('stops the game until the player chooses', () => {
    const g = lost()
    expect(g.game.view()).toMatchObject({ status: 'outOfHearts', hearts: 0, canUndo: false })
    const time = g.game.elapsed()
    g.slide([0, 0], [0, 3])
    vi.advanceTimersByTime(5000)
    expect(g.kind(0, 2)).toBe('empty')
    expect(g.game.elapsed()).toBe(time)
  })

  it('keep going: same board and time, new hearts', () => {
    const g = lost()
    const time = g.game.elapsed()
    g.game.keepGoing()
    expect(g.game.view()).toMatchObject({ status: 'playing', hearts: 3, mistakes: 3, keptGoing: true })
    expect(g.kind(2, 2)).toBe('x')
    vi.advanceTimersByTime(1000)
    expect(g.game.elapsed()).toBe(time + 1000)
  })

  it('retry: everything new', () => {
    const g = lost()
    g.game.retry()
    expect(g.game.view()).toMatchObject({ board: g.start, status: 'playing', hearts: 3, mistakes: 0, keptGoing: false })
    expect(g.game.view().score.points).toBe(0)
    vi.advanceTimersByTime(5000)
    expect(g.game.elapsed()).toBe(0)
  })
})

describe('time', () => {
  it('starts at the first move and pauses in the background', () => {
    const g = round(corner)
    vi.advanceTimersByTime(5000)
    expect(g.game.elapsed()).toBe(0)
    g.tap(2, 2)
    vi.advanceTimersByTime(3000)
    g.game.setActive(false)
    vi.advanceTimersByTime(60_000)
    g.game.setActive(true)
    vi.advanceTimersByTime(1000)
    expect(g.game.elapsed()).toBe(4000)
  })

  it('does not start by leaving and coming back', () => {
    const g = round(corner)
    g.game.setActive(false)
    g.game.setActive(true)
    vi.advanceTimersByTime(1000)
    expect(g.game.elapsed()).toBe(0)
  })
})

describe('winning', () => {
  it('ends the moment the last track is laid, even in the middle of a slide', () => {
    const g = round(corner)
    // One fast swipe that shoots past the end must not cost a heart.
    g.slide([0, 0], [0, 4], [4, 4], [4, 1])
    expect(g.game.view()).toMatchObject({ status: 'solved', hearts: 3, progress: 1, canUndo: false })
    const time = g.game.elapsed()
    vi.advanceTimersByTime(5000)
    expect(g.game.elapsed()).toBe(time)
    g.tap(2, 2)
    expect(g.kind(2, 2)).toBe('empty')
  })

  it('every sample level can be played to the end without a mistake', () => {
    for (const level of sampleLevels(pool as Level[])) {
      const g = round(level)
      const grid = parseSolution(level.solution, level.w, level.h)
      let { r, c } = level.entry
      let side: Side = level.entry.side
      const path: [number, number][] = []
      while (grid[r]?.[c]) {
        path.push([r, c])
        const out = otherSide(grid[r]![c]!, side)
        r += DELTA[out].dr
        c += DELTA[out].dc
        side = OPPOSITE[out]
      }
      g.slide(...path)
      expect(g.game.view(), level.id).toMatchObject({ status: 'solved', mistakes: 0 })
    }
  })
})
