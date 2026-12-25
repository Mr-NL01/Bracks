import { describe, expect, it } from 'vitest'
import { JOURNEY, levelAt, LEVELS, numbersOn, PACKS } from '../data/levels'
import { reveal } from '../engine/assist'
import { CellMark, EdgeState, cellView, cloneBoard, setEdge, setMark, type Board } from '../engine/board'
import { createCheck } from '../engine/check'
import { crossOut, type Cell } from '../engine/game'
import type { Level } from '../engine/level'
import { createRng } from '../engine/random'
import { boardFromLevel } from '../engine/setup'
import { findHint } from './hint'

const solved = (level: Level) => boardFromLevel(level, { solved: true })
const allCells = ({ w, h }: Level): Cell[] => Array.from({ length: w * h }, (_, i) => ({ r: Math.floor(i / w), c: i % w }))

/** Everything on the board is also in the solution. */
function expectRight(level: Level, b: Board) {
  const solution = solved(level)
  b.edges.forEach((e, i) => {
    if (e === EdgeState.Track) expect(solution.edges[i]).toBe(EdgeState.Track)
  })
  for (const { r, c } of allCells(level)) {
    if (cellView(b, r, c).kind === 'x') expect(cellView(solution, r, c).kind).toBe('empty')
  }
}

/** Lays a random part of the solution, and some X marks. */
function partly(level: Level, seed: number): Board {
  const random = createRng(seed)
  const solution = solved(level)
  let b = boardFromLevel(level)
  for (const cell of allCells(level)) {
    const isTrack = cellView(solution, cell.r, cell.c).kind !== 'empty'
    if (random() < 0.3) b = isTrack ? (reveal(b, solution, cell) ?? b) : crossOut(b, [cell])
  }
  return b
}

describe('Smart Hint', () => {
  // In groups and with extra time: this is a lot of work when all tests run at once.
  it.each([
    ...JOURNEY.pages.map((name, page) => ({ name: `every level of ${name}`, places: numbersOn(page).map((number) => ({ pack: JOURNEY, number })) })),
    // The last level of a page is its hardest.
    ...JOURNEY.pages.map((_, page) => ({ name: `a level of every size, difficulty ${page + 1}`, places: PACKS.slice(1).map((pack) => ({ pack, number: 25 * (page + 1) })) })),
  ])('solves $name, one right step at a time', { timeout: 30_000 }, ({ places }) => {
    for (const level of places.map(levelAt)) {
      const check = createCheck(level)
      let board = boardFromLevel(level)
      for (let n = 0; !check.solved(board); n++) {
        expect(n).toBeLessThan(200)
        const hint = findHint(level, board)!
        expect(hint.cells.length).toBeGreaterThan(0)
        board = hint.result
      }
      expectRight(level, board)
      expect(findHint(level, board)).toBeNull()
    }
  })

  it('is right from any board, and always changes something', () => {
    LEVELS.forEach((level, i) => {
      const board = partly(level, i)
      expectRight(level, board)
      const hint = findHint(level, board)!
      expect(hint.result).not.toEqual(board)
      expectRight(level, hint.result)
    })
  })

  it('first points out what is wrong', () => {
    const level = LEVELS[0]!
    const solution = solved(level)
    const board = boardFromLevel(level)
    const hidden = allCells(level).filter(({ r, c }) => cellView(board, r, c).kind === 'empty' && cellView(solution, r, c).kind !== 'empty')
    const crossed = cloneBoard(board)
    setMark(crossed, hidden[0]!.r, hidden[0]!.c, CellMark.X)
    const cross = findHint(level, crossed)!
    expect(cross).toMatchObject({ title: 'Something is not right', cells: [hidden[0]] })
    expect(cross.text).toContain('This cross is in the wrong place')
    expect(cross.result).toEqual(board)

    // Two neighbours with track that are not connected in the solution.
    const from = allCells(level).find(({ r, c }) => {
      const right = c + 1 < level.w ? cellView(solution, r, c + 1).kind : 'empty'
      return cellView(solution, r, c).kind !== 'empty' && right !== 'empty' && solution.edges[r * (level.w + 1) + c + 1] !== EdgeState.Track
    })!
    const joined = cloneBoard(board)
    setEdge(joined, from.r, from.c, 'E', EdgeState.Track)
    const connection = findHint(level, joined)!
    expect(connection.cells).toEqual([from, { r: from.r, c: from.c + 1 }])
    expectRight(level, connection.result)
  })

  it('explains the open cells of full lines only when a step needs them', () => {
    const level = LEVELS[0]!
    let withEmpty = 0
    let without = 0
    let board = boardFromLevel(level)
    for (let hint = findHint(level, board); hint; hint = findHint(level, board)) {
      expect(hint.text.includes('grey crosses')).toBe(hint.empty.length > 0)
      for (const { r, c } of hint.empty) expect(cellView(solved(level), r, c).kind).toBe('empty')
      if (hint.empty.length > 0) withEmpty++
      else without++
      board = hint.result
    }
    expect(withEmpty).toBeGreaterThan(0)
    expect(without).toBeGreaterThan(0)
  })
})

describe('reveal', () => {
  it('fills in any cell, also through wrong marks and connections around it', () => {
    LEVELS.slice(0, 20).forEach((level, i) => {
      const solution = solved(level)
      const random = createRng(i)
      const messy = boardFromLevel(level)
      const isTrack = ({ r, c }: Cell) => cellView(solution, r, c).kind !== 'empty'
      for (const cell of allCells(level)) {
        const { r, c } = cell
        if (cellView(messy, r, c).kind === 'empty' && random() < 0.5) setMark(messy, r, c, CellMark.X)
        else if (c + 1 < level.w && isTrack(cell) && isTrack({ r, c: c + 1 }) && random() < 0.3) setEdge(messy, r, c, 'E', EdgeState.Track)
      }
      for (const cell of allCells(level)) {
        const { r, c } = cell
        const next = reveal(messy, solution, cell)
        const want = cellView(solution, r, c)
        expect(cellView(next ?? messy, r, c)).toEqual(want.kind === 'empty' ? { kind: 'x' } : want)
        if (next) expect(reveal(next, solution, cell)).toBeNull()
      }
    })
  })
})
