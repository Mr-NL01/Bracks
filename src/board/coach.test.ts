import { describe, expect, it } from 'vitest'
import { DEFAULT_TUNING } from '../data/config'
import { LEVELS } from '../data/levels'
import { COACH } from '../data/tutorial'
import { CellMark, EdgeState, cellView, cloneBoard, setEdge, setMark, trackSides, type Board } from '../engine/board'
import { clueStates, createCheck } from '../engine/check'
import { createGame } from '../engine/game'
import { routeCells } from '../engine/route'
import { boardFromLevel } from '../engine/setup'
import { coach, type Coaching } from './coach'
import { pathCells, stepDone } from './guide'
import { createTouch } from './touch'

const first = LEVELS.slice(0, 3)

/** Makes the move the finger shows, with the normal controls. */
function makeMove(level: (typeof first)[number], b: Board, { show }: Coaching) {
  const game = createGame(b, level, () => 0, undefined, { practice: true })
  const touch = createTouch(game, () => DEFAULT_TUNING)
  const points = pathCells(show).map(({ r, c }) => ({ x: c + 0.5, y: r + 0.5 }))
  for (const time of show.move === 'double' ? [0, 120] : [0]) {
    touch.down(points[0]!, time)
    points.slice(1).forEach((p, i) => touch.move(p, time + 100 + i * 20))
    touch.up(time + 1000)
  }
  return game
}

describe('help for a stuck player', () => {
  it.each(first)('brings you to the end of $id with the moves it shows, and says only what is true', (level) => {
    let b = boardFromLevel(level)
    const check = createCheck(level)
    let moves = 0
    for (let help = coach(level, b); help; help = coach(level, b)) {
      const { look, show } = help
      expect(look.move).toBeUndefined()
      expect(Boolean(look.line) || look.cells!.length === 1).toBe(true)
      const { line } = show
      if (show.text === COACH.full || show.text === COACH.zero) {
        const states = clueStates(level, b)
        expect((line!.kind === 'row' ? states.rows : states.cols)[line!.index]).toBe('done')
      }
      if (show.text.startsWith('It needs')) {
        const open = Array.from({ length: line!.kind === 'row' ? level.w : level.h }, (_, i) => (line!.kind === 'row' ? [line!.index, i] : [i, line!.index]) as [number, number])
          .filter(([r, c]) => cellView(b, r, c).kind === 'empty')
        expect(show.text).toBe(COACH.needsAll(open.length))
        expect(show.cells).toEqual(open)
      }
      const game = makeMove(level, b, help)
      expect(stepDone(game.board, show)).toBe(true)
      expect(game.view().mistakes).toBe(0)
      b = game.board
      expect(++moves).toBeLessThan(80)
    }
    expect(check.solved(b)).toBe(true)
  })

  it('points out what is wrong first', () => {
    const level = first[0]!
    const cell = routeCells(level).find(({ r, c }) => cellView(boardFromLevel(level), r, c).kind === 'empty')!
    const crossed = cloneBoard(boardFromLevel(level))
    setMark(crossed, cell.r, cell.c, CellMark.X)
    const help = coach(level, crossed)!
    expect(help.look).toEqual({ text: COACH.lookCell, cells: [[cell.r, cell.c]] })
    expect(help.show).toMatchObject({ text: COACH.wrongCross, action: COACH.uncross, move: 'tap', path: [[cell.r, cell.c]] })
    const { board } = makeMove(level, crossed, help)
    expect(cellView(board, cell.r, cell.c).kind).toBe('empty')
  })

  it('points out track that is connected the wrong way', () => {
    const level = first[0]!
    const solution = boardFromLevel(level, { solved: true })
    // Two track cells next to each other that the route doesn't connect.
    const cells = routeCells(level)
    const [a, b] = cells
      .flatMap((from) => cells.filter((to) => to.r === from.r && to.c === from.c + 1).map((to) => [from, to] as const))
      .find(([from]) => !trackSides(solution, from.r, from.c).includes('E'))!
    const wrong = cloneBoard(boardFromLevel(level))
    setEdge(wrong, a.r, a.c, 'E', EdgeState.Track)
    const { look, show } = coach(level, wrong)!
    expect(look.cells).toEqual([[a.r, a.c]])
    expect(show).toMatchObject({ text: COACH.wrongWay, action: COACH.change, move: undefined, cells: [[a.r, a.c], [b.r, b.c]] })
  })

  it('has nothing to say about a solved level', () => {
    expect(coach(first[0]!, boardFromLevel(first[0]!, { solved: true }))).toBeNull()
  })

  it('has texts that fit on one line of a small phone', () => {
    const texts = Object.values(COACH).flatMap((t) => (typeof t === 'string' ? [t] : typeof t === 'object' ? Object.values(t) : []))
    for (const text of [...texts, COACH.needsAll(8), COACH.lookLine({ kind: 'column', index: 0 })]) expect(text.length).toBeLessThanOrEqual(45)
  })
})
