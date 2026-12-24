import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_TUNING, PINCH_GRACE_MS } from '../data/config'
import pool from '../data/pool.json'
import { cellView } from '../engine/board'
import { createCheck } from '../engine/check'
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

// Goes right, down and back left: cells (0, 0) and (1, 0) both have track, but don't belong together.
const bend = levelFromPath({
  id: 'bend',
  w: 5,
  h: 5,
  entry: { r: 0, c: 0, side: 'W' },
  moves: 'ESW',
  exitSide: 'W',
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
  it('never checks an X: it is a note', () => {
    const g = round(corner)
    g.tap(0, 2)
    g.slide([1, 0], [1, 4])
    vi.advanceTimersByTime(1000)
    expect(g.kind(0, 2)).toBe('x')
    expect([0, 1, 2, 3, 4].map((c) => g.kind(1, c))).toEqual(['x', 'x', 'x', 'x', 'x'])
    expect(g.game.view()).toMatchObject({ hearts: 3, mistakes: 0 })
    // Nothing on the screen tells that two of them are wrong.
    expect(g.game.view().progress).toBe(0)
    expect(g.game.view().score.points).toBe(0)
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

  it('turns a wrong ? into an X', () => {
    const g = round(corner)
    g.tap(2, 2)
    vi.advanceTimersByTime(100)
    g.tap(2, 2)
    expect(g.kind(2, 2)).toBe('x')
    expect(g.game.view()).toMatchObject({ hearts: 2, missed: { cell: { r: 2, c: 2 }, side: null } })
    g.game.undo()
    expect(g.kind(2, 2)).toBe('empty')
    expect(g.game.view()).toMatchObject({ hearts: 2, canUndo: false })
  })

  it('stops a track slide at the first wrong step, which becomes an X, and keeps the rest', () => {
    const g = round(corner)
    g.slide([0, 0], [0, 2], [3, 2], [3, 4])
    expect([0, 1, 2, 3].map((c) => g.kind(0, c))).toEqual(['piece', 'piece', 'stub', 'empty'])
    expect(g.kind(1, 2)).toBe('x')
    expect(g.kind(2, 2)).toBe('empty')
    expect(g.game.view()).toMatchObject({ hearts: 2, mistakes: 1, missed: { cell: { r: 1, c: 2 }, side: 'N' } })
    g.game.undo()
    expect(g.game.board).toBe(g.start)
  })

  it('connects two track cells even if that is wrong, and does not tell', () => {
    const g = round(bend)
    g.slide([0, 0], [1, 0])
    expect([g.kind(0, 0), g.kind(1, 0)]).toEqual(['piece', 'piece'])
    expect(g.game.view()).toMatchObject({ hearts: 3, mistakes: 0, status: 'playing', missed: null })
    // The right way replaces it.
    g.slide([0, 0], [0, 1], [1, 1], [1, 0])
    expect(g.game.view()).toMatchObject({ hearts: 3, status: 'solved' })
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
    vi.advanceTimersByTime(1000)
    for (const c of [0, 1, 2]) {
      g.slide([0, c], [1, c])
      g.slide([0, c], [0, c + 1])
    }
    vi.advanceTimersByTime(1000)
    return g
  }

  it('stops the game until the player chooses', () => {
    const g = lost()
    expect(g.game.view()).toMatchObject({ status: 'outOfHearts', hearts: 0, canUndo: false })
    const time = g.game.elapsed()
    g.slide([0, 2], [0, 4])
    vi.advanceTimersByTime(5000)
    expect(g.kind(0, 3)).toBe('empty')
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

describe('sliding across a complete piece', () => {
  const level = sampleLevels(pool as Level[])[9]!
  const column = (g: ReturnType<typeof round>) => Array.from({ length: 10 }, (_, r) => g.kind(r, 0))

  it('fills the whole first column of the 10×10 level of tier 2, over the piece in F1', () => {
    const g = round(level)
    expect(column(g)[5]).toBe('piece')
    g.tap(0, 0)
    vi.advanceTimersByTime(100)
    g.tap(0, 0)
    g.slide([0, 0], [9, 0])
    expect(column(g)).toEqual(['stub', ...Array(3).fill('piece'), 'stub', 'piece', 'stub', ...Array(2).fill('piece'), 'stub'])
    expect(g.game.view().hearts).toBe(3)
    g.game.undo()
    expect(column(g).filter((kind) => kind === 'empty')).toHaveLength(8)
  })

  it('works upwards too', () => {
    const g = round(level)
    g.tap(9, 0)
    vi.advanceTimersByTime(100)
    g.tap(9, 0)
    g.slide([9, 0], [0, 0])
    expect(column(g)).not.toContain('empty')
    expect(g.game.view().hearts).toBe(3)
  })
})

describe('filling rows and columns', () => {
  it('one slide fills every stretch of track cells in every sample level, whatever turns they take', () => {
    let count = 0
    for (const level of sampleLevels(pool as Level[])) {
      const { track } = createCheck(level)
      const lines = [
        ...level.rows.map((_, r) => level.cols.map((_, c): [number, number] => [r, c])),
        ...level.cols.map((_, c) => level.rows.map((_, r): [number, number] => [r, c])),
      ]
      for (const line of lines.flatMap((l) => [l, [...l].reverse()])) {
        let run: [number, number][] = []
        for (const cell of [...line, null]) {
          if (cell && track({ r: cell[0], c: cell[1] })) {
            run.push(cell)
            continue
          }
          if (run.length > 1) {
            const g = round(level)
            if (g.kind(...run[0]!) === 'empty') {
              g.tap(...run[0]!)
              g.tap(...run[0]!)
            }
            g.slide(run[0]!, run.at(-1)!)
            const where = `${level.id} from ${run[0]} to ${run.at(-1)}`
            expect(run.filter((c) => g.kind(...c) === 'empty'), where).toEqual([])
            expect(g.game.view().hearts, where).toBe(3)
            count++
          }
          run = []
        }
      }
    }
    expect(count).toBeGreaterThan(500)
  })

  it('costs a heart to go on into a cell without any track, but not to shoot past the end a little', () => {
    const g = round(corner)
    g.slide([0, 0], [0, 3])
    g.slide([4, 4], [1, 4])
    // Joins the two at the corner, and lifts the finger half a cell too far.
    g.touch.down({ x: 4.5, y: 1.5 }, Date.now())
    g.touch.move({ x: 4.5, y: 0.5 }, Date.now() + 100)
    g.touch.move({ x: 3.6, y: 0.5 }, Date.now() + 200)
    g.touch.up(Date.now() + 300)
    expect(g.game.view()).toMatchObject({ hearts: 3, status: 'solved' })
    const other = round(corner)
    other.slide([0, 0], [0, 2], [1, 2])
    expect(other.kind(1, 2)).toBe('x')
    expect(other.game.view().hearts).toBe(2)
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

  /** The cells of the route, from entrance to exit. */
  const route = (level: Level) => {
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
    return path
  }

  it('every sample level can be played to the end without a mistake', () => {
    for (const level of sampleLevels(pool as Level[])) {
      const g = round(level)
      g.slide(...route(level))
      expect(g.game.view(), level.id).toMatchObject({ status: 'solved', mistakes: 0 })
    }
  })

  it('also when all track cells were connected in the wrong way first', () => {
    let wrong = 0
    for (const level of sampleLevels(pool as Level[])) {
      const g = round(level)
      const path = route(level)
      const isTrack = createCheck(level).track
      // Connect every track cell to the ones right of it and below it, as far as that goes.
      for (const [dr, dc] of [[0, 1], [1, 0]] as const) {
        for (const [r, c] of path) {
          if (!isTrack({ r: r + dr, c: c + dc })) continue
          if (g.kind(r, c) === 'empty') {
            g.tap(r, c)
            g.tap(r, c)
          }
          g.slide([r, c], [r + dr, c + dc])
        }
      }
      // No piece ever gets a third side, and no track is lost.
      for (const [r, c] of path) expect(['unknownTrack', 'stub', 'piece'], level.id).toContain(g.kind(r, c))
      expect(g.game.view(), level.id).toMatchObject({ hearts: 3, mistakes: 0 })
      // On a rare level this way happens to be the right one.
      if (g.game.view().status === 'solved') continue
      wrong++
      expect(g.game.view().progress).toBeLessThan(1)
      expect(g.game.view().onlyConnect, level.id).toBe(true)
      g.slide(...path)
      expect(g.game.view(), level.id).toMatchObject({ status: 'solved', mistakes: 0, onlyConnect: false })
    }
    expect(wrong).toBeGreaterThan(25)
  })

  it('tells what a whole move earned and where it ended, but not after undo', () => {
    const g = round(corner)
    g.slide([0, 0], [0, 1], [0, 2], [0, 3])
    const { gain, at, score } = g.game.view()
    expect(gain).toEqual({ points: score.points, cell: { r: 0, c: 3 } })
    expect(score.points).toBeGreaterThan(0)
    expect(at).toEqual({ r: 0, c: 3 })
    g.tap(3, 0)
    expect(g.game.view()).toMatchObject({ at: { r: 3, c: 0 }, gain })
    g.game.undo()
    expect(g.game.view().at).toBeNull()
    g.game.retry()
    expect(g.game.view().gain).toBeNull()
  })

  it('says that only connections are left once every track cell is found, and not before', () => {
    const g = round(bend)
    const find = (r: number, c: number) => {
      g.tap(r, c)
      g.tap(r, c)
    }
    expect(g.game.view().onlyConnect).toBe(false)
    find(0, 1)
    expect(g.game.view().onlyConnect).toBe(false)
    find(1, 1)
    expect(g.game.view()).toMatchObject({ onlyConnect: true, status: 'playing' })
    g.game.undo()
    expect(g.game.view().onlyConnect).toBe(false)
  })
})
