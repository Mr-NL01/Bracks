import { levelFromPath, type Level } from './level'
import { DELTA, isSide, type Side } from './pieces'
import { routeCells } from './route'

/**
 * A level as one short line of text, about a tenth of its size in levels.json, so 1,000 of them don't slow
 * down the app. Everything else follows from the route:
 *
 *   seed · entrance (row.column.side) · the steps of the route · exit side · given pieces (place on the route)
 *   "11002 0.1.N SSEESW S 0.4.17"
 */
export function packLevel(level: Level): string {
  const route = routeCells(level)
  const steps = route.slice(0, -1).map((cell) => cell.to)
  const givens = level.givens.map((g) => route.findIndex((cell) => cell.r === g.r && cell.c === g.c)).sort((a, b) => a - b)
  const { r, c, side } = level.entry
  return [level.seed, [r, c, side].join('.'), steps.join(''), level.exit.side, givens.join('.')].join(' ')
}

/** The id of a packed level, without reading the rest. */
export const packedId = (size: string, text: string): string => `${size}-${text.slice(0, text.indexOf(' '))}`

export function unpackLevel(w: number, h: number, text: string): Level {
  const [seed = '', entry = '', moves = '', exitSide = '', givens = ''] = text.split(' ')
  const [r, c, side] = entry.split('.')
  const id = packedId(`${w}x${h}`, text)
  if (!isSide(side) || !isSide(exitSide)) throw new Error(`${id}: damaged level`)
  const cells: [number, number][] = [[Number(r), Number(c)]]
  for (const move of moves) {
    const [row, col] = cells.at(-1)!
    const { dr, dc } = DELTA[move as Side]
    cells.push([row + dr, col + dc])
  }
  const level = levelFromPath({
    id,
    w,
    h,
    entry: { r: Number(r), c: Number(c), side },
    moves,
    exitSide,
    givenCells: givens === '' ? [] : givens.split('.').map((at) => cells[Number(at)]!),
  })
  // In the order of levels.json: row by row.
  level.givens.sort((a, b) => a.r - b.r || a.c - b.c)
  return { ...level, seed: Number(seed) }
}
