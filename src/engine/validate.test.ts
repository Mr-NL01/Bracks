import { describe, expect, it } from 'vitest'
import { levelFromPath, type Level } from './level'
import { validateLevel } from './validate'

const good: Level = levelFromPath({
  id: 'v',
  w: 8,
  h: 8,
  entry: { r: 0, c: 0, side: 'N' },
  moves: 'SSSSEEEENNNNEEE',
  exitSide: 'E',
  givenCells: [[4, 0]],
})

function expectError(level: Level, pattern: RegExp) {
  const result = validateLevel(level)
  expect(result.ok).toBe(false)
  expect(result.errors.join('\n')).toMatch(pattern)
}

describe('validateLevel', () => {
  it('accepts a consistent level', () => {
    expect(validateLevel(good)).toEqual({ ok: true, errors: [], trackCells: 16 })
  })

  it('rejects sizes outside 8–12 × 8–16', () => {
    const small = levelFromPath({ id: 's', w: 3, h: 3, entry: { r: 0, c: 0, side: 'W' }, moves: 'EE', exitSide: 'E' })
    expectError(small, /outside/)
  })

  it('rejects an entrance that is not on the border', () => {
    expectError({ ...good, entry: { r: 0, c: 0, side: 'S' } }, /entrance .* not on the border/)
    expectError({ ...good, exit: { r: 3, c: 3, side: 'E' } }, /exit .* not on the border/)
  })

  it('rejects clues that do not match the solution', () => {
    expectError({ ...good, rows: good.rows.map((n, i) => (i === 0 ? n + 1 : n)) }, /row clues/)
    expectError({ ...good, cols: [...good.cols].reverse() }, /column clues/)
  })

  it('rejects givens that do not match the solution', () => {
    expectError({ ...good, givens: [{ r: 4, c: 0, p: 'H' }] }, /does not match/)
    expectError({ ...good, givens: [{ r: 7, c: 7, p: 'H' }] }, /does not match/)
  })

  it('rejects a broken route', () => {
    // remove one piece in the middle of the route
    const rows = good.solution.split(' / ')
    rows[2] = rows[2]!.replace(/^V/, '.')
    expectError({ ...good, solution: rows.join(' / ') }, /route breaks/)
  })

  it('rejects extra track that is not on the route (e.g. a separate loop)', () => {
    const rows = good.solution.split(' / ').map((r) => r.split(' '))
    rows[6]!.splice(5, 2, 'SE', 'SW')
    rows[7]!.splice(5, 2, 'NE', 'NW')
    const solution = rows.map((r) => r.join(' ')).join(' / ')
    const withLoop = { ...good, solution, rows: [...good.rows.slice(0, 6), 2, 2], cols: good.cols.map((n, i) => (i === 5 || i === 6 ? n + 2 : n)) }
    expectError(withLoop, /not on the route/)
  })

  it('rejects a route that ends before the exit', () => {
    expectError({ ...good, exit: { r: 0, c: 7, side: 'N' } }, /leaves the grid|route breaks/)
  })

  it('reports an unreadable solution instead of throwing', () => {
    expectError({ ...good, solution: 'H H' }, /solution has 1 rows/)
  })
})
