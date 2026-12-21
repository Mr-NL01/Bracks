import { describe, expect, it } from 'vitest'
import {
  LevelFormatError,
  cluesFromSolution,
  formatSolution,
  levelFromPath,
  parseLevel,
  parseSolution,
  type SolutionGrid,
} from './level'

const tiny: SolutionGrid = [
  ['SE', 'H', 'SW'],
  [null, null, 'V'],
]

describe('solution string', () => {
  it('formats rows with " / " and cells with spaces', () => {
    expect(formatSolution(tiny)).toBe('SE H SW / . . V')
  })
  it('parses back to the same grid', () => {
    expect(parseSolution('SE H SW / . . V', 3, 2)).toEqual(tiny)
  })
  it('rejects the wrong size or unknown pieces', () => {
    expect(() => parseSolution('SE H / . .', 3, 2)).toThrow(LevelFormatError)
    expect(() => parseSolution('SE H SW', 3, 2)).toThrow(LevelFormatError)
    expect(() => parseSolution('SE X SW / . . V', 3, 2)).toThrow(/unknown piece/)
  })
})

describe('clues', () => {
  it('counts track cells per row and column', () => {
    expect(cluesFromSolution(tiny)).toEqual({ rows: [3, 1], cols: [1, 1, 2] })
  })
})

describe('levelFromPath', () => {
  const level = levelFromPath({
    id: 'mini',
    w: 3,
    h: 3,
    entry: { r: 0, c: 0, side: 'W' },
    moves: 'EESWWS',
    exitSide: 'S',
    givenCells: [[1, 1]],
  })

  it('builds pieces along the route', () => {
    expect(level.solution).toBe('H H SW / SE H NW / V . .')
  })
  it('finds the exit at the last cell', () => {
    expect(level.exit).toEqual({ r: 2, c: 0, side: 'S' })
  })
  it('computes clues and givens', () => {
    expect(level.rows).toEqual([3, 3, 1])
    expect(level.cols).toEqual([3, 2, 2])
    expect(level.givens).toEqual([{ r: 1, c: 1, p: 'H' }])
  })
  it('rejects a route that crosses itself or leaves the grid', () => {
    const base = { id: 'x', w: 3, h: 3, entry: { r: 0, c: 0, side: 'W' as const }, exitSide: 'S' as const }
    expect(() => levelFromPath({ ...base, moves: 'ESWN' })).toThrow(/twice/)
    expect(() => levelFromPath({ ...base, moves: 'EEE' })).toThrow(/leaves the grid/)
  })
})

describe('parseLevel', () => {
  const json = {
    id: 'p2-014',
    w: 3,
    h: 2,
    entry: { r: 0, c: 0, side: 'W' },
    exit: { r: 1, c: 2, side: 'S' },
    rows: [3, 1],
    cols: [1, 1, 2],
    givens: [{ r: 0, c: 1, p: 'H' }],
    solution: 'H H SW / . . V',
    difficulty: { tier: 2, score: 37, techniques: ['fullLine'] },
    seed: 88231,
  }

  it('accepts the SPEC §7.2 format and survives a JSON round trip', () => {
    const level = parseLevel(JSON.parse(JSON.stringify(json)))
    expect(level).toEqual(json)
    expect(parseLevel(JSON.parse(JSON.stringify(level)))).toEqual(level)
  })
  it('rejects malformed levels with a clear message', () => {
    expect(() => parseLevel(null)).toThrow(LevelFormatError)
    expect(() => parseLevel({ ...json, entry: { r: 0, c: 0, side: 'Q' } })).toThrow(/entry/)
    expect(() => parseLevel({ ...json, givens: [{ r: 0, c: 1, p: 'X' }] })).toThrow(/givens\[0\]/)
    expect(() => parseLevel({ ...json, rows: [1, -1] })).toThrow(/rows/)
    expect(() => parseLevel({ ...json, seed: 1.5 })).toThrow(/seed/)
  })
})
