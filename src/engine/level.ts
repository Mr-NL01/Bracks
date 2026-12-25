import { DELTA, OPPOSITE, isPiece, isSide, pieceFromSides, type Piece, type Side } from './pieces'

/** A border cell plus the side that faces outside the grid. */
export interface Port {
  r: number
  c: number
  side: Side
}

export interface Given {
  r: number
  c: number
  p: Piece
}

export interface Difficulty {
  tier: number
  score: number
  techniques: string[]
}

/** One level, as stored in levels.json (SPEC §7.2). */
export interface Level {
  id: string
  w: number
  h: number
  entry: Port
  exit: Port
  rows: number[]
  cols: number[]
  givens: Given[]
  /** See `formatSolution`. */
  solution: string
  difficulty?: Difficulty
  seed?: number
}

/** Solution grid: `grid[r][c]` is a piece, or null for an empty cell. */
export type SolutionGrid = (Piece | null)[][]

export const SIZE_LIMITS = { minW: 6, maxW: 12, minH: 6, maxH: 16 } as const

/**
 * Solution string format: rows top to bottom separated by " / ",
 * cells left to right separated by a space, "." for an empty cell.
 * Example (3×2): "SE H SW / . . V"
 */
export function formatSolution(grid: SolutionGrid): string {
  return grid.map((row) => row.map((p) => p ?? '.').join(' ')).join(' / ')
}

export function parseSolution(text: string, w: number, h: number): SolutionGrid {
  const rows = text.split('/').map((r) => r.trim().split(/\s+/))
  if (rows.length !== h) throw new LevelFormatError(`solution has ${rows.length} rows, expected ${h}`)
  return rows.map((tokens, r) => {
    if (tokens.length !== w) {
      throw new LevelFormatError(`solution row ${r} has ${tokens.length} cells, expected ${w}`)
    }
    return tokens.map((t, c) => {
      if (t === '.') return null
      if (isPiece(t)) return t
      throw new LevelFormatError(`solution cell (${r},${c}) has unknown piece "${t}"`)
    })
  })
}

/** Row and column clues: the number of track cells per line. */
export function cluesFromSolution(grid: SolutionGrid): { rows: number[]; cols: number[] } {
  const h = grid.length
  const w = grid[0]?.length ?? 0
  const rows = grid.map((row) => row.filter((p) => p !== null).length)
  const cols = Array.from({ length: w }, (_, c) =>
    Array.from({ length: h }, (_, r) => grid[r]![c]).filter((p) => p !== null).length,
  )
  return { rows, cols }
}

export class LevelFormatError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'LevelFormatError'
  }
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function isInt(v: unknown): v is number {
  return typeof v === 'number' && Number.isInteger(v)
}

function parsePort(v: unknown, name: string): Port {
  if (!isRecord(v) || !isInt(v.r) || !isInt(v.c) || !isSide(v.side)) {
    throw new LevelFormatError(`${name} must be { r, c, side }`)
  }
  return { r: v.r, c: v.c, side: v.side }
}

function parseIntArray(v: unknown, name: string): number[] {
  if (!Array.isArray(v) || !v.every((n) => isInt(n) && n >= 0)) {
    throw new LevelFormatError(`${name} must be a list of whole numbers`)
  }
  return v as number[]
}

/** Checks the shape of a level read from JSON. Use `validateLevel` to check its logic. */
export function parseLevel(raw: unknown): Level {
  if (!isRecord(raw)) throw new LevelFormatError('level must be an object')
  const { id, w, h, givens, solution, difficulty, seed } = raw
  if (typeof id !== 'string' || id === '') throw new LevelFormatError('id must be a non-empty string')
  if (!isInt(w) || !isInt(h) || w < 1 || h < 1) throw new LevelFormatError('w and h must be positive whole numbers')
  if (!Array.isArray(givens)) throw new LevelFormatError('givens must be a list')
  const parsedGivens = givens.map((g, i) => {
    if (!isRecord(g) || !isInt(g.r) || !isInt(g.c) || !isPiece(g.p)) {
      throw new LevelFormatError(`givens[${i}] must be { r, c, p }`)
    }
    return { r: g.r, c: g.c, p: g.p }
  })
  if (typeof solution !== 'string') throw new LevelFormatError('solution must be a string')
  const level: Level = {
    id,
    w,
    h,
    entry: parsePort(raw.entry, 'entry'),
    exit: parsePort(raw.exit, 'exit'),
    rows: parseIntArray(raw.rows, 'rows'),
    cols: parseIntArray(raw.cols, 'cols'),
    givens: parsedGivens,
    solution,
  }
  if (difficulty !== undefined) {
    if (
      !isRecord(difficulty) ||
      !isInt(difficulty.tier) ||
      typeof difficulty.score !== 'number' ||
      !Array.isArray(difficulty.techniques) ||
      !difficulty.techniques.every((t) => typeof t === 'string')
    ) {
      throw new LevelFormatError('difficulty must be { tier, score, techniques }')
    }
    level.difficulty = {
      tier: difficulty.tier,
      score: difficulty.score,
      techniques: difficulty.techniques as string[],
    }
  }
  if (seed !== undefined) {
    if (!isInt(seed)) throw new LevelFormatError('seed must be a whole number')
    level.seed = seed
  }
  return level
}

/** A hand-drawn route: start at `entry`, then one letter (N/E/S/W) per step, leave via `exitSide`. */
export interface PathSpec {
  id: string
  w: number
  h: number
  entry: Port
  moves: string
  exitSide: Side
  /** Cells whose solution piece is given to the player. */
  givenCells?: [number, number][]
}

/** Builds a complete level from a route. Throws if the route leaves the grid or crosses itself. */
export function levelFromPath(spec: PathSpec): Level {
  const { w, h, entry } = spec
  const grid: SolutionGrid = Array.from({ length: h }, () => Array<Piece | null>(w).fill(null))
  const moves = [...spec.moves].map((m) => {
    if (!isSide(m)) throw new Error(`${spec.id}: unknown move "${m}"`)
    return m
  })
  let r = entry.r
  let c = entry.c
  let inSide: Side = entry.side
  for (let i = 0; i <= moves.length; i++) {
    if (r < 0 || r >= h || c < 0 || c >= w) throw new Error(`${spec.id}: route leaves the grid at (${r},${c})`)
    if (grid[r]![c] !== null) throw new Error(`${spec.id}: route visits (${r},${c}) twice`)
    const outSide = i < moves.length ? moves[i]! : spec.exitSide
    grid[r]![c] = pieceFromSides(inSide, outSide)
    if (i < moves.length) {
      r += DELTA[outSide].dr
      c += DELTA[outSide].dc
      inSide = OPPOSITE[outSide]
    }
  }
  const { rows, cols } = cluesFromSolution(grid)
  return {
    id: spec.id,
    w,
    h,
    entry: { ...entry },
    exit: { r, c, side: spec.exitSide },
    rows,
    cols,
    givens: (spec.givenCells ?? []).map(([gr, gc]) => {
      const p = grid[gr]?.[gc]
      if (!p) throw new Error(`${spec.id}: given cell (${gr},${gc}) has no track`)
      return { r: gr, c: gc, p }
    }),
    solution: formatSolution(grid),
  }
}
