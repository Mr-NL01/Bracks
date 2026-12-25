import { parseSolution, type Level } from '../engine/level'
import { routeCells } from '../engine/route'

/** Comparing levels, so no two of them feel the same (SPEC §6.1, §6.5). */

/** The same for a level and all its mirrored and turned versions. */
export function shape(l: Level): string {
  let grid = parseSolution(l.solution, l.w, l.h).map((row) => row.map((p) => (p ? '#' : '.')))
  const forms: string[] = []
  for (let turn = 0; turn < 4; turn++) {
    forms.push(grid.map((row) => row.join('')).join('/'), grid.map((row) => [...row].reverse().join('')).join('/'))
    grid = grid[0]!.map((_, c) => grid.map((row) => row[c]!).reverse())
  }
  return forms.sort()[0]!
}

/** Every step of the route from one cell to the next, on a board that is mirrored or turned. */
function steps(level: Level, turned: boolean, flipR: boolean, flipC: boolean): Set<number> {
  const at = routeCells(level).map(({ r, c }) => {
    const [row, col] = [flipR ? level.h - 1 - r : r, flipC ? level.w - 1 - c : c]
    return turned ? col * 100 + row : row * 100 + col
  })
  // The middle of a step is a place of its own, whatever the direction.
  return new Set(at.slice(1).map((cell, i) => cell + at[i]!))
}

const FLIPS = [false, true]

/**
 * How much of two routes is the same, from 0 to 1, in the most similar position: mirrored and turned versions count
 * too. 0 for boards of another size.
 */
export function likeness(a: Level, b: Level): number {
  const mine = steps(a, false, false, false)
  let most = 0
  for (const turned of FLIPS) {
    if ((turned ? b.h : b.w) !== a.w || (turned ? b.w : b.h) !== a.h) continue
    for (const flipR of FLIPS) {
      for (const flipC of FLIPS) {
        const other = steps(b, turned, flipR, flipC)
        let same = 0
        for (const step of other) if (mine.has(step)) same++
        most = Math.max(most, (2 * same) / Math.max(1, mine.size + other.size))
      }
    }
  }
  return most
}
