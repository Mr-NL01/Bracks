import { describe, expect, it } from 'vitest'
import { CellMark, EdgeState, createBoard, placePiece, setEdge, setMark } from '../engine/board'
import { generateLevel } from '../generator/generate'
import { boardAfter, grade, isConflict, nextDeduction, solveByRules, type Deduction } from './rules'
import type { Puzzle } from './types'

/** A puzzle whose clues never trigger a line rule by themselves (5×5, entrance left, exit right). */
const loose: Puzzle = {
  w: 5,
  h: 5,
  rows: [2, 2, 3, 2, 2],
  cols: [2, 2, 3, 2, 2],
  entry: { r: 0, c: 0, side: 'W' },
  exit: { r: 4, c: 4, side: 'E' },
  givens: [],
}

function next(p: Puzzle, b = createBoard(p.w, p.h)): Deduction {
  const d = nextDeduction(p, b)
  if (!d || isConflict(d)) throw new Error(`expected a deduction, got ${JSON.stringify(d)}`)
  return d
}

describe('techniques', () => {
  it('T3 zero line', () => {
    const d = next({ ...loose, rows: [2, 0, 3, 2, 2] })
    expect(d.technique).toBe('zeroLine')
    expect(d.changes).toHaveLength(5)
    expect(d.text).toContain('Row 2')
  })

  it('T1 line is full', () => {
    const b = createBoard(5, 5)
    setMark(b, 1, 0, CellMark.Track)
    setMark(b, 1, 3, CellMark.Track)
    const d = next(loose, b)
    expect(d.technique).toBe('lineFull')
    expect(d.changes).toEqual([1, 2, 4].map((c) => ({ kind: 'x', r: 1, c })))
  })

  it('T2 line needs all', () => {
    const b = createBoard(5, 5)
    for (const c of [0, 1, 2]) setMark(b, 1, c, CellMark.X)
    const d = next(loose, b)
    expect(d.technique).toBe('lineNeedsAll')
    expect(d.changes).toEqual([3, 4].map((c) => ({ kind: 'track', r: 1, c })))
  })

  it('T5 forced continuation', () => {
    const b = createBoard(5, 5)
    setEdge(b, 2, 2, 'W', EdgeState.Track)
    setMark(b, 1, 2, CellMark.X)
    setMark(b, 3, 2, CellMark.X)
    const d = next({ ...loose, cols: [2, 2, 2, 2, 2] }, b)
    expect(d.technique).toBe('forced')
    expect(d.changes).toEqual([{ kind: 'edge', r: 2, c: 2, side: 'E' }])
  })

  it('T6 border', () => {
    const b = createBoard(5, 5)
    setEdge(b, 0, 4, 'W', EdgeState.Track)
    const d = next({ ...loose, rows: [3, 2, 3, 2, 2] }, b)
    expect(d.technique).toBe('border')
    expect(d.changes).toEqual([{ kind: 'edge', r: 0, c: 4, side: 'S' }])
  })

  it('T4 dead end', () => {
    const b = createBoard(5, 5)
    setMark(b, 0, 3, CellMark.X)
    const d = next(loose, b)
    expect(d.technique).toBe('deadEnd')
    expect(d.changes).toEqual([{ kind: 'x', r: 0, c: 4 }])
  })

  it('T7 corner cell', () => {
    const b = createBoard(5, 5)
    setMark(b, 0, 4, CellMark.Track)
    const d = next(loose, b)
    expect(d.technique).toBe('cornerCell')
    expect(d.changes.map((c) => c.kind === 'edge' && c.side).sort()).toEqual(['S', 'W'])
  })

  it('T8 no loops, and names every blocked way', () => {
    // A U of track around the open side between (1,1) and (1,2): joining the ends makes a loop.
    const p = { ...loose, rows: [2, 3, 3, 4, 2], cols: [1, 4, 4, 4, 4] }
    const b = createBoard(5, 5)
    placePiece(b, 2, 1, 'NE')
    placePiece(b, 2, 2, 'NW')
    for (const r of [0, 1, 2]) setMark(b, r, 0, CellMark.X)
    const d = next(p, b)
    expect(d.technique).toBe('noLoops')
    expect(d.changes).toEqual([{ kind: 'edge', r: 1, c: 1, side: 'N' }])
    expect(d.text).toContain('Going right would')
    expect(d.text).toContain('It must go up')
  })

  it('T9 no early finish', () => {
    // Entrance and exit stubs next to each other while the clues need much more track.
    const p: Puzzle = {
      ...loose,
      rows: [2, 3, 4, 4, 2],
      cols: [3, 4, 4, 4, 4],
      entry: { r: 0, c: 0, side: 'W' },
      exit: { r: 1, c: 0, side: 'W' },
    }
    const b = createBoard(5, 5)
    setEdge(b, 0, 0, 'W', EdgeState.Track)
    setEdge(b, 1, 0, 'W', EdgeState.Track)
    const d = next(p, b)
    expect(d.technique).toBe('noEarlyFinish')
    expect(d.changes).toEqual([{ kind: 'edge', r: 0, c: 0, side: 'E' }])
  })

  it('T10 parity and T12 look-ahead show up in harder levels, with their reasons', () => {
    const steps = Array.from({ length: 12 }, (_, i) => solveByRules(generateLevel(8, 8, i + 1, { logic: 4 })!.level).steps).flat()
    const parity = steps.find((d) => d.technique === 'parity')!
    expect(parity.cut).toBeDefined()
    expect(parity.text).toMatch(/an (odd|even) number of times/)
    const ahead = steps.find((d) => d.technique === 'lookAhead')!
    expect(ahead.text).toMatch(/^Suppose .* So that can't be right\.$/)
  })

  it('T11 line budget', () => {
    // Row 3 can take 1 more cell, so a cell there can't go straight on to the left and right.
    const p: Puzzle = { ...loose, rows: [3, 3, 2, 3, 3], cols: [3, 3, 3, 3, 3] }
    const b = createBoard(5, 5)
    setMark(b, 2, 2, CellMark.Track)
    setMark(b, 1, 2, CellMark.X)
    const d = next(p, b)
    expect(d.technique).toBe('lineBudget')
    expect(d.changes).toEqual([{ kind: 'edge', r: 2, c: 2, side: 'S' }])
  })

  it('reports a board that breaks a clue', () => {
    const b = createBoard(5, 5)
    for (const c of [0, 1, 2]) setMark(b, 1, c, CellMark.Track)
    expect(isConflict(nextDeduction(loose, b))).toBe(true)
  })

  it('leaves tier 2 techniques out when asked', () => {
    const b = createBoard(5, 5)
    setMark(b, 0, 4, CellMark.Track)
    expect(nextDeduction(loose, b, 1)).toBeNull()
  })
})

describe('solveByRules', () => {
  it('can replay up to any step', () => {
    const { level } = generateLevel(8, 8, 3, { logic: 2 })!
    const { steps, board } = solveByRules(level)
    expect(boardAfter(level, steps, steps.length)).toEqual(board)
    expect(boardAfter(level, steps, 0)).not.toEqual(board)
  })
})

describe('grade', () => {
  const step = (technique: Deduction['technique']): Deduction => ({ technique, text: '', changes: [] })

  it('takes the tier of the hardest technique and scores it higher', () => {
    const easy = grade([step('lineFull'), step('forced')])
    const hard = grade([step('lineFull'), step('noLoops')])
    expect(easy.tier).toBe(1)
    expect(hard.tier).toBe(2)
    expect(hard.score).toBeGreaterThan(easy.score)
    expect(hard.techniques).toEqual(['lineFull', 'noLoops'])
  })
})
