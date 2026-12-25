import { COACH, type TutorialStep } from '../data/tutorial'
import { findWrong } from '../engine/assist'
import { cellView, inBounds, trackSides, type Board } from '../engine/board'
import { clueStates } from '../engine/check'
import { hasTrack, type Cell } from '../engine/game'
import type { Level } from '../engine/level'
import { DELTA } from '../engine/pieces'
import { boardFromLevel } from '../engine/setup'
import { findHint, type Hint } from '../solver/hint'
import type { LineRef } from '../solver/techniques'

/**
 * Help for a player who is stuck in the first levels (SPEC §6.1): first only where to look, and later the
 * move and why. The player still makes the move.
 */
export interface Coaching {
  look: TutorialStep
  /** `text` is the reason, `action` what to do. */
  show: TutorialStep & { action: string }
}

const same = (a: Cell, b: Cell) => a.r === b.r && a.c === b.c
const near = (a: Cell, b: Cell) => Math.abs(a.r - b.r) + Math.abs(a.c - b.c) <= 1
const inLine = ({ kind, index }: LineRef, { r, c }: Cell) => (kind === 'row' ? r : c) === index
const pairs = (cells: Cell[]) => cells.map(({ r, c }): [number, number] => [r, c])

function coaching(about: { line?: LineRef; cells?: Cell[] }, text: string, move?: TutorialStep['move'], path: Cell[] = [], action = move ? COACH.action[move] : COACH.change): Coaching {
  const { line, cells = path } = about
  return {
    look: line ? { text: COACH.lookLine(line), line } : { text: COACH.lookCell, cells: pairs(cells.slice(0, 1)) },
    show: { text, action, move, path: pairs(path), line, cells: pairs(cells) },
  }
}

/** Open cells next to each other in this line, around `cell`: crossed off in one slide. */
function openAround(b: Board, { kind }: LineRef, cell: Cell): Cell[] {
  const step = kind === 'row' ? { r: 0, c: 1 } : { r: 1, c: 0 }
  const walk = (way: 1 | -1) => {
    const run: Cell[] = []
    for (let { r, c } = cell; ; ) {
      r += step.r * way
      c += step.c * way
      if (!inBounds(b, r, c) || cellView(b, r, c).kind !== 'empty') return run
      run.push({ r, c })
    }
  }
  return [...walk(-1).reverse(), cell, ...walk(1)]
}

const crossOff = (about: { line?: LineRef; cells?: Cell[] }, text: string, path: Cell[]) => coaching(about, text, path.length > 1 ? 'cross' : 'tap', path)

/** A row or column that has all its track, with cells the player left open. */
function fullLine(level: Level, b: Board, cell: Cell): Coaching {
  const { rows } = clueStates(level, b)
  const lines: LineRef[] = [
    { kind: 'row', index: cell.r },
    { kind: 'column', index: cell.c },
  ]
  const line = lines[rows[cell.r] === 'done' ? 0 : 1]!
  const clue = line.kind === 'row' ? level.rows[line.index] : level.cols[line.index]
  return crossOff({ line }, clue === 0 ? COACH.zero : COACH.full, openAround(b, line, cell))
}

/** The way the new connections of a hint go, from a cell that has track already. */
function newTrack(b: Board, { result, cells, focus }: Hint): Cell[] {
  const next = (from: Cell, seen: Cell[]) =>
    trackSides(result, from.r, from.c)
      .filter((side) => !trackSides(b, from.r, from.c).includes(side))
      .map((side) => ({ r: from.r + DELTA[side].dr, c: from.c + DELTA[side].dc }))
      .find((to) => inBounds(b, to.r, to.c) && !seen.some((cell) => same(cell, to)))
  const start = [...(focus ? [focus] : []), ...cells].find((cell) => hasTrack(b, cell) && next(cell, []))
  if (!start) return []
  const path = [start]
  for (let to = next(start, path); to; to = next(to, path)) path.push(to)
  return path
}

/** What a stuck player can do now, on their own board. Null when the level is solved. */
export function coach(level: Level, b: Board): Coaching | null {
  const { crosses, connections } = findWrong(b, boardFromLevel(level, { solved: true }))
  if (crosses[0]) return coaching({}, COACH.wrongCross, 'tap', [crosses[0]], COACH.uncross)
  if (connections[0]) {
    const { side, ...cell } = connections[0]
    return coaching({ cells: [cell, { r: cell.r + DELTA[side].dr, c: cell.c + DELTA[side].dc }] }, COACH.wrongWay)
  }

  const hint = findHint(level, b)
  if (!hint) return null
  const { line, focus, cells, empty, technique } = hint
  // First cross off what the step depends on: the green numbers.
  const open = empty.find((cell) => (line && inLine(line, cell)) || [...(focus ? [focus] : []), ...cells].some((other) => near(cell, other))) ?? empty[0]
  if (open) return fullLine(level, b, open)

  const path = newTrack(b, hint)
  if (path.length > 1) return coaching({ line, cells: path }, technique === 'forced' || technique === 'border' ? COACH.oneWay : COACH.thisWay, 'lay', path)
  const kind = ({ r, c }: Cell) => cellView(hint.result, r, c).kind
  const crossed = cells.filter((cell) => kind(cell) === 'x')
  if (crossed[0]) {
    if (technique === 'zeroLine' || technique === 'lineFull') return fullLine(level, b, crossed[0])
    return crossOff({ line, cells: crossed.slice(0, 1) }, technique === 'deadEnd' ? COACH.closed : COACH.empty, crossed.slice(0, 1))
  }
  const text = line && technique === 'lineNeedsAll' ? COACH.needsAll(cells.length) : COACH.track
  return coaching({ line, cells }, text, 'double', cells.slice(0, 1))
}
