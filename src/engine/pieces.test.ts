import { describe, expect, it } from 'vitest'
import { PIECES, otherSide, pieceFromSides, pieceHasSide, pieceSides } from './pieces'

describe('pieces', () => {
  it('round-trips every piece through its sides', () => {
    for (const p of PIECES) {
      const [a, b] = pieceSides(p)
      expect(pieceFromSides(a, b)).toBe(p)
      expect(pieceFromSides(b, a)).toBe(p)
    }
  })
  it('names pieces after the sides they connect', () => {
    expect(pieceFromSides('W', 'E')).toBe('H')
    expect(pieceFromSides('S', 'N')).toBe('V')
    expect(pieceFromSides('E', 'N')).toBe('NE')
    expect(pieceFromSides('W', 'S')).toBe('SW')
  })
  it('finds the other side of a piece', () => {
    expect(otherSide('SE', 'S')).toBe('E')
    expect(otherSide('H', 'E')).toBe('W')
    expect(() => otherSide('H', 'N')).toThrow()
  })
  it('rejects a piece from one side twice', () => {
    expect(() => pieceFromSides('N', 'N')).toThrow()
  })
  it('knows which sides a piece has', () => {
    expect(pieceHasSide('NW', 'W')).toBe(true)
    expect(pieceHasSide('NW', 'E')).toBe(false)
  })
})
