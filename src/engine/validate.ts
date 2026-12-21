import { DELTA, OPPOSITE, otherSide, pieceHasSide, type Side } from './pieces'
import { SIZE_LIMITS, cluesFromSolution, parseSolution, LevelFormatError, type Level, type Port } from './level'

export interface ValidationResult {
  ok: boolean
  errors: string[]
  /** Number of cells on the route (only when the solution could be read). */
  trackCells?: number
}

function onBorderFacingOut(p: Port, w: number, h: number): boolean {
  switch (p.side) {
    case 'N':
      return p.r === 0
    case 'S':
      return p.r === h - 1
    case 'W':
      return p.c === 0
    case 'E':
      return p.c === w - 1
  }
}

function sameList(a: number[], b: number[]): boolean {
  return a.length === b.length && a.every((v, i) => v === b[i])
}

/**
 * Checks that a level is internally consistent (PLAN step 2):
 * size in range, entrance and exit on the border, the solution is one simple route
 * from entrance to exit, clues match the solution and givens match the solution.
 * Uniqueness is checked separately by the solver (step 3).
 */
export function validateLevel(level: Level): ValidationResult {
  const errors: string[] = []
  const { w, h, entry, exit } = level

  if (w < SIZE_LIMITS.minW || w > SIZE_LIMITS.maxW || h < SIZE_LIMITS.minH || h > SIZE_LIMITS.maxH) {
    errors.push(`size ${w}×${h} is outside ${SIZE_LIMITS.minW}–${SIZE_LIMITS.maxW} × ${SIZE_LIMITS.minH}–${SIZE_LIMITS.maxH}`)
  }
  for (const [name, port] of [['entrance', entry], ['exit', exit]] as const) {
    if (!onBorderFacingOut(port, w, h)) {
      errors.push(`${name} (${port.r},${port.c}) side ${port.side} is not on the border facing out`)
    }
  }
  if (entry.r === exit.r && entry.c === exit.c) errors.push('entrance and exit are in the same cell')

  let grid
  try {
    grid = parseSolution(level.solution, w, h)
  } catch (e) {
    if (e instanceof LevelFormatError) return { ok: false, errors: [...errors, e.message] }
    throw e
  }

  // Walk the route from the entrance.
  const visited = Array.from({ length: h }, () => Array<boolean>(w).fill(false))
  let steps = 0
  let r = entry.r
  let c = entry.c
  let inSide: Side = entry.side
  let reachedExit = false
  for (;;) {
    const piece = grid[r]?.[c]
    if (!piece) {
      errors.push(`route breaks: cell (${r},${c}) has no track`)
      break
    }
    if (!pieceHasSide(piece, inSide)) {
      errors.push(`route breaks: piece ${piece} at (${r},${c}) has no ${inSide} side`)
      break
    }
    if (visited[r]![c]) {
      errors.push(`route visits (${r},${c}) twice`)
      break
    }
    visited[r]![c] = true
    steps++
    const out = otherSide(piece, inSide)
    if (r === exit.r && c === exit.c && out === exit.side) {
      reachedExit = true
      break
    }
    const nr = r + DELTA[out].dr
    const nc = c + DELTA[out].dc
    if (nr < 0 || nr >= h || nc < 0 || nc >= w) {
      errors.push(`route leaves the grid at (${r},${c}) side ${out} without reaching the exit`)
      break
    }
    r = nr
    c = nc
    inSide = OPPOSITE[out]
  }

  const trackCells = grid.flat().filter((p) => p !== null).length
  if (reachedExit && steps !== trackCells) {
    errors.push(`${trackCells - steps} track cell(s) are not on the route`)
  }

  const clues = cluesFromSolution(grid)
  if (!sameList(level.rows, clues.rows)) errors.push(`row clues ${level.rows.join(',')} should be ${clues.rows.join(',')}`)
  if (!sameList(level.cols, clues.cols)) errors.push(`column clues ${level.cols.join(',')} should be ${clues.cols.join(',')}`)

  const seen = new Set<string>()
  for (const g of level.givens) {
    const key = `${g.r},${g.c}`
    if (seen.has(key)) errors.push(`given at (${key}) appears twice`)
    seen.add(key)
    const actual = grid[g.r]?.[g.c]
    if (actual !== g.p) errors.push(`given ${g.p} at (${key}) does not match the solution (${actual ?? 'empty'})`)
  }

  return { ok: errors.length === 0, errors, trackCells }
}
