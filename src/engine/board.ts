import { SIDES, pieceFromSides, pieceSides, type Piece, type Side } from './pieces'

/**
 * Edge model (SPEC §4.1). The board state is a set of edges between neighbouring cells
 * and between border cells and the outside, plus a per-cell mark.
 *
 * Edge ids: first all edges that cross a vertical grid line (x = 0..w, per row),
 * then all edges that cross a horizontal grid line (y = 0..h, per column).
 */
export const EdgeState = { Unknown: 0, Track: 1, Blocked: 2 } as const
export type EdgeState = (typeof EdgeState)[keyof typeof EdgeState]

/** Per-cell mark set by the player: X (empty) or a `?` tile (track, shape unknown). */
export const CellMark = { None: 0, X: 1, Track: 2 } as const
export type CellMark = (typeof CellMark)[keyof typeof CellMark]

export interface Board {
  readonly w: number
  readonly h: number
  readonly edges: Uint8Array
  readonly marks: Uint8Array
}

export function createBoard(w: number, h: number): Board {
  return {
    w,
    h,
    edges: new Uint8Array(h * (w + 1) + (h + 1) * w),
    marks: new Uint8Array(w * h),
  }
}

export function cloneBoard(b: Board): Board {
  return { w: b.w, h: b.h, edges: b.edges.slice(), marks: b.marks.slice() }
}

export function inBounds(b: { w: number; h: number }, r: number, c: number): boolean {
  return r >= 0 && r < b.h && c >= 0 && c < b.w
}

/** Id of the edge on `side` of cell (r, c). Neighbouring cells share the same edge id. */
export function edgeId(b: Board, r: number, c: number, side: Side): number {
  const { w } = b
  switch (side) {
    case 'W':
      return r * (w + 1) + c
    case 'E':
      return r * (w + 1) + c + 1
    case 'N':
      return b.h * (w + 1) + r * w + c
    case 'S':
      return b.h * (w + 1) + (r + 1) * w + c
  }
}

export function getEdge(b: Board, r: number, c: number, side: Side): EdgeState {
  return b.edges[edgeId(b, r, c, side)] as EdgeState
}

export function setEdge(b: Board, r: number, c: number, side: Side, state: EdgeState): void {
  b.edges[edgeId(b, r, c, side)] = state
}

export function getMark(b: Board, r: number, c: number): CellMark {
  return b.marks[r * b.w + c] as CellMark
}

export function setMark(b: Board, r: number, c: number, mark: CellMark): void {
  b.marks[r * b.w + c] = mark
}

/** Sides of cell (r, c) that have a track edge. */
export function trackSides(b: Board, r: number, c: number): Side[] {
  return SIDES.filter((s) => getEdge(b, r, c, s) === EdgeState.Track)
}

/** Lay a whole piece in a cell (sets both of its edges to track). */
export function placePiece(b: Board, r: number, c: number, piece: Piece): void {
  for (const s of pieceSides(piece)) setEdge(b, r, c, s, EdgeState.Track)
}

/** What the player sees in a cell, derived from edges and marks (SPEC §4.1). */
export type CellView =
  | { kind: 'empty' }
  | { kind: 'x' }
  | { kind: 'unknownTrack' }
  | { kind: 'stub'; side: Side }
  | { kind: 'piece'; piece: Piece }
  | { kind: 'invalid'; sides: Side[] }

export function cellView(b: Board, r: number, c: number): CellView {
  const sides = trackSides(b, r, c)
  if (sides.length === 2) return { kind: 'piece', piece: pieceFromSides(sides[0]!, sides[1]!) }
  if (sides.length === 1) return { kind: 'stub', side: sides[0]! }
  if (sides.length > 2) return { kind: 'invalid', sides }
  const mark = getMark(b, r, c)
  if (mark === CellMark.X) return { kind: 'x' }
  if (mark === CellMark.Track) return { kind: 'unknownTrack' }
  return { kind: 'empty' }
}
