import { describe, expect, it } from 'vitest'
import { createGuide, pathCells, resumeAt, stepDone } from '../board/guide'
import { createTouch, type Touch } from '../board/touch'
import { cellView } from '../engine/board'
import { clueStates, createCheck } from '../engine/check'
import { createGame, type Cell, type Game } from '../engine/game'
import { boardFromLevel } from '../engine/setup'
import type { SlidePoint } from '../engine/slide'
import { findHint } from '../solver/hint'
import { DEFAULT_TUNING } from './config'
import { LEVELS } from './levels'
import { TUTORIAL, TUTORIAL_LEVELS, type TutorialStep } from './tutorial'

const levels = LEVELS.slice(0, 3)
const start = (n: number) => createGame(boardFromLevel(levels[n]!), levels[n]!, () => 0, undefined, { practice: true })
const middle = ({ r, c }: Cell): SlidePoint => ({ x: c + 0.5, y: r + 0.5 })

/** One finger through these points; `wobble` moves it off the path. */
function finger(touch: Touch, points: SlidePoint[], time = 0) {
  touch.down(points[0]!, time)
  points.slice(1).forEach((p, i) => touch.move(p, time + 100 + i * 20))
  touch.up(time + 1000)
}

/** Does a step the way the text asks. */
function follow(game: Game, step: TutorialStep): boolean {
  let done = false
  const guide = createGuide(createTouch(game, () => DEFAULT_TUNING), game, step, () => (done = true))
  const points = pathCells(step).map(middle)
  if (points.length > 1) finger(guide, points.map((p, i) => ({ x: p.x + (i % 2 ? 0.3 : -0.3), y: p.y + (i % 2 ? -0.3 : 0.3) })))
  else {
    for (const time of step.move === 'double' ? [0, 120] : [0]) {
      guide.down(points[0]!, time)
      guide.up(time + 40)
    }
  }
  return done
}

describe('tutorial', () => {
  it('belongs to the first three levels', () => {
    expect(TUTORIAL_LEVELS).toEqual(levels.map((l) => l.id))
  })

  it('shows every gesture', () => {
    const moves = new Set(Object.values(TUTORIAL).flatMap((steps) => steps.map((s) => s.move)))
    expect([...moves].filter(Boolean).sort()).toEqual(['cross', 'double', 'lay', 'tap'])
  })

  it.each([0, 1, 2])('teaches only what is right in level %#, and leaves something to do', (n) => {
    const level = levels[n]!
    const steps = TUTORIAL[level.id]!
    const game = start(n)
    const check = createCheck(level)
    steps.forEach((step, i) => {
      if (!step.move) return
      expect(stepDone(game.board, step)).toBe(false)
      expect(follow(game, step)).toBe(true)
      expect(resumeAt(game.board, steps)).toBe(i + 1)
    })
    expect(game.view().mistakes).toBe(0)
    for (let r = 0; r < level.h; r++) {
      for (let c = 0; c < level.w; c++) if (cellView(game.board, r, c).kind === 'x') expect(check.track({ r, c })).toBe(false)
    }
    expect(check.progress(game.board)).toBeLessThan(0.6)
    // Everything laid is part of the solution, connections too.
    expect(findHint(level, game.board)!.title).not.toBe('Something is not right')
  })

  it('says nothing about the numbers that is not true', () => {
    // Level 1: the first number is green from the start.
    expect(clueStates(levels[0]!, boardFromLevel(levels[0]!)).rows[0]).toBe('done')
    expect(levels[0]!.rows[0]).toBe(1)
    // Level 2: a 0, a 7, and a full row.
    expect(levels[1]!.cols[7]).toBe(0)
    expect(levels[1]!.rows[3]).toBe(7)
    expect(clueStates(levels[1]!, boardFromLevel(levels[1]!)).rows[2]).toBe('done')
  })
})

describe('a guided move', () => {
  const [, , tap, cross, lay] = TUTORIAL[levels[0]!.id]!

  it('ignores the rest of the board', () => {
    const game = start(0)
    const guide = createGuide(createTouch(game, () => DEFAULT_TUNING), game, tap!, () => {})
    finger(guide, [{ x: 4.5, y: 4.5 }])
    expect(game.view().canUndo).toBe(false)
  })

  it('takes back a slide that stops halfway, and ignores a tap', () => {
    const game = start(0)
    const board = game.board
    const guide = createGuide(createTouch(game, () => DEFAULT_TUNING), game, cross!, () => {})
    finger(guide, [{ x: 2.5, y: 0.5 }, { x: 4.6, y: 0.5 }])
    expect(game.board).toBe(board)
    finger(guide, [{ x: 2.5, y: 0.5 }])
    expect(game.board).toBe(board)
  })

  it('crosses off from either end, in one fast swipe', () => {
    const game = start(0)
    let done = false
    const guide = createGuide(createTouch(game, () => DEFAULT_TUNING), game, cross!, () => (done = true))
    finger(guide, [{ x: 7.5, y: 0.6 }, { x: 2.4, y: 0.2 }])
    expect(done).toBe(true)
  })

  it('keeps to its path when the finger goes too far', () => {
    const game = start(0)
    let done = false
    const guide = createGuide(createTouch(game, () => DEFAULT_TUNING), game, lay!, () => (done = true))
    finger(guide, [{ x: 1.5, y: 0.5 }, { x: 2.4, y: 2 }, { x: 3.5, y: 6 }])
    expect(done).toBe(true)
    expect(game.view().mistakes).toBe(0)
  })
})

it('never runs out of hearts in practice, but does count the mistakes', () => {
  const game = start(0)
  const miss = () => game.mistake({ cell: { r: 0, c: 0 }, side: null })
  miss()
  game.refill()
  expect(game.view()).toMatchObject({ hearts: 2, mistakes: 1, status: 'playing' })
  miss()
  miss()
  expect(game.view()).toMatchObject({ hearts: 0, mistakes: 3, status: 'playing' })
  // Closed before the new hearts came.
  const again = createGame(boardFromLevel(levels[0]!), levels[0]!, () => 0, game.save()!, { practice: true })
  expect(again.view()).toMatchObject({ hearts: 3, mistakes: 3, status: 'playing' })
  game.refill()
  expect(game.view()).toMatchObject({ hearts: 3, mistakes: 3, status: 'playing' })
})
