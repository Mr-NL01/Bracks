/** The four sides of a cell. */
export type Side = 'N' | 'E' | 'S' | 'W'

/** Track pieces, named after the two sides they connect (SPEC §7.2). */
export type Piece = 'H' | 'V' | 'NE' | 'NW' | 'SE' | 'SW'

export const SIDES: readonly Side[] = ['N', 'E', 'S', 'W']
export const PIECES: readonly Piece[] = ['H', 'V', 'NE', 'NW', 'SE', 'SW']

const PIECE_SIDES: Record<Piece, readonly [Side, Side]> = {
  H: ['W', 'E'],
  V: ['N', 'S'],
  NE: ['N', 'E'],
  NW: ['N', 'W'],
  SE: ['S', 'E'],
  SW: ['S', 'W'],
}

export const OPPOSITE: Record<Side, Side> = { N: 'S', S: 'N', E: 'W', W: 'E' }

/** Row/column step when leaving a cell through a side. */
export const DELTA: Record<Side, { dr: number; dc: number }> = {
  N: { dr: -1, dc: 0 },
  S: { dr: 1, dc: 0 },
  E: { dr: 0, dc: 1 },
  W: { dr: 0, dc: -1 },
}

export function isPiece(value: unknown): value is Piece {
  return typeof value === 'string' && (PIECES as readonly string[]).includes(value)
}

export function isSide(value: unknown): value is Side {
  return typeof value === 'string' && (SIDES as readonly string[]).includes(value)
}

export function pieceSides(piece: Piece): readonly [Side, Side] {
  return PIECE_SIDES[piece]
}

export function pieceHasSide(piece: Piece, side: Side): boolean {
  const [a, b] = PIECE_SIDES[piece]
  return a === side || b === side
}

/** The piece connecting two different sides. */
export function pieceFromSides(a: Side, b: Side): Piece {
  for (const p of PIECES) {
    const [x, y] = PIECE_SIDES[p]
    if ((x === a && y === b) || (x === b && y === a)) return p
  }
  throw new Error(`No piece connects ${a} to ${b}`)
}

/** The side of the piece that is not `side`. */
export function otherSide(piece: Piece, side: Side): Side {
  const [a, b] = PIECE_SIDES[piece]
  if (a === side) return b
  if (b === side) return a
  throw new Error(`Piece ${piece} has no ${side} side`)
}
