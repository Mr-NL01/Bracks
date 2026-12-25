import { findWrong, putRight, reveal } from '../engine/assist'
import { CellMark, cellView, cloneBoard, setMark, type Board } from '../engine/board'
import { clueStates } from '../engine/check'
import type { Cell } from '../engine/game'
import type { Level } from '../engine/level'
import { DELTA } from '../engine/pieces'
import { boardFromLevel } from '../engine/setup'
import { applyDeduction, isConflict, nextDeduction, onlyWay, type Change, type Deduction } from './rules'
import { TECHNIQUES, hintText, type LineRef, type TechniqueId } from './techniques'

/** A Smart Hint (SPEC §5): the easiest next step on the player's own board, with the reason. */
export interface Hint {
  title: string
  text: string
  /** The rule behind it, if there is one. */
  technique?: TechniqueId
  /** The row or column the reasoning is about. */
  line?: LineRef
  /** The grid line just before this row or column. */
  cut?: LineRef
  /** The cell the reasoning is about. */
  focus?: Cell
  /** The cells that change. */
  cells: Cell[]
  /** Cells the player left open although their row or column is full: the reasoning counts them as empty. */
  empty: Cell[]
  /** The board with the hint carried out. */
  result: Board
}

/** Open cells in rows and columns that have all their track: the green number already says they are empty. */
function openInFullLines(level: Level, b: Board): Cell[] {
  const { rows, cols } = clueStates(level, b)
  const list: Cell[] = []
  for (let r = 0; r < b.h; r++) {
    for (let c = 0; c < b.w; c++) {
      if ((rows[r] === 'done' || cols[c] === 'done') && cellView(b, r, c).kind === 'empty') list.push({ r, c })
    }
  }
  return list
}

function wrongHint(b: Board, solution: Board): Hint | null {
  const wrong = findWrong(b, solution)
  const { crosses, connections } = wrong
  if (crosses.length + connections.length === 0) return null
  return {
    ...hintText.wrong(crosses.length, connections.length),
    cells: changedCells([...crosses.map((x) => ({ kind: 'x' as const, ...x })), ...connections.map((x) => ({ kind: 'edge' as const, ...x }))]),
    empty: [],
    result: putRight(b, wrong),
  }
}

/** Both cells of a new connection, or the cell itself. */
function changedCells(changes: Change[]): Cell[] {
  const cells = new Map<string, Cell>()
  for (const ch of changes) {
    const { r, c } = ch
    cells.set(`${r},${c}`, { r, c })
    if (ch.kind !== 'edge') continue
    const other = { r: r + DELTA[ch.side].dr, c: c + DELTA[ch.side].dc }
    cells.set(`${other.r},${other.c}`, other)
  }
  return [...cells.values()]
}

/**
 * One hint may be several small steps of the same kind, so it is worth its ticket: all cells with only
 * one opening, or track that can go only one way for a few cells in a row.
 */
function takeTogether(level: Level, b: Board, first: Deduction): Deduction {
  const board = cloneBoard(b)
  const changes: Change[] = []
  const isWay = first.technique === 'forced' || first.technique === 'border'
  let steps = 0
  for (let next: Deduction | null = first; next; ) {
    applyDeduction(board, next)
    changes.push(...next.changes)
    steps++
    if (isWay) {
      next = onlyWay(level, board, changedCells(next.changes)[1]!)
    } else {
      const found = first.technique === 'deadEnd' ? nextDeduction(level, board, 1) : null
      next = found && !isConflict(found) && found.technique === 'deadEnd' ? found : null
    }
  }
  if (steps === 1) return first
  const text = isWay ? hintText.ways(steps) : hintText.deadEnds(steps)
  return { ...first, text, changes, focus: isWay ? first.focus : undefined }
}

/** Do two steps say the same? */
const same = (a: Deduction, b: Deduction) => a.text === b.text && JSON.stringify(a.changes) === JSON.stringify(b.changes)

function stepHint(level: Level, b: Board): Hint | null {
  const empty = openInFullLines(level, b)
  const crossed = cloneBoard(b)
  for (const { r, c } of empty) setMark(crossed, r, c, CellMark.X)
  const first = nextDeduction(level, crossed)
  if (!first || isConflict(first)) return null
  const step = takeTogether(level, crossed, first)

  // The full lines are only worth mentioning when the step needs them.
  const alone = empty.length > 0 ? nextDeduction(level, b, 4, false) : first
  const needsEmpty = !alone || isConflict(alone) || !same(takeTogether(level, b, alone), step)
  const result = cloneBoard(b)
  applyDeduction(result, step)
  const { line, cut, focus } = step
  return {
    title: TECHNIQUES[step.technique].title,
    technique: step.technique,
    text: needsEmpty ? `${step.text} ${hintText.fullLines}` : step.text,
    ...{ line, cut, focus },
    cells: changedCells(step.changes),
    empty: needsEmpty ? empty : [],
    result,
  }
}

/** Null only when the level is solved. */
export function findHint(level: Level, b: Board): Hint | null {
  const solution = boardFromLevel(level, { solved: true })
  const found = wrongHint(b, solution) ?? stepHint(level, b)
  if (found) return found
  // The rules don't get any further from here: give one cell away.
  for (let r = 0; r < b.h; r++) {
    for (let c = 0; c < b.w; c++) {
      const cell = { r, c }
      const result = cellView(solution, r, c).kind === 'empty' ? null : reveal(b, solution, cell)
      if (result) return { ...hintText.answer, focus: cell, cells: [cell], empty: [], result }
    }
  }
  return null
}
