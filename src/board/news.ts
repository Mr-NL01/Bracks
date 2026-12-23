import { useState } from 'react'
import { cellView, type Board } from '../engine/board'
import { clueStates } from '../engine/check'
import type { Cell } from '../engine/game'
import type { Level } from '../engine/level'
import { growth, type Growth } from './growth'

/** Something the player just did in a cell. */
export interface NewCell {
  /** Goes up with every change, so the same cell can be animated again. */
  id: number
  /** New track; absent if the cell only got an X or a `?`, or lost a connection. */
  growth?: Growth
}

/**
 * What changed on the board because of the player, to animate it once (SPEC §9.2). Things stay in here
 * until they change again: their animation is over by then, and taking them out would cut it short.
 */
export interface News {
  board: Board
  id: number
  /** By cell number (row × width + column). */
  cells: ReadonlyMap<number, NewCell>
  /** Clues that became right, such as `row3`. */
  clues: ReadonlySet<string>
  /** Rows and columns that became full: the right number of track cells and an X everywhere else. */
  lines: ReadonlyMap<string, number>
}

/** `row3` or `column0` for every line that is done, and those that are completely filled in too. */
function lineStates(level: Level, b: Board) {
  const { rows, cols } = clueStates(level, b)
  const filled = (r: number, c: number) => cellView(b, r, c).kind !== 'empty'
  const done = new Set<string>()
  const full = new Set<string>()
  rows.forEach((state, r) => {
    if (state !== 'done') return
    done.add(`row${r}`)
    if (cols.every((_, c) => filled(r, c))) full.add(`row${r}`)
  })
  cols.forEach((state, c) => {
    if (state !== 'done') return
    done.add(`column${c}`)
    if (rows.every((_, r) => filled(r, c))) full.add(`column${c}`)
  })
  return { done, full }
}

/** Nothing is new when a level opens. */
export function noNews(board: Board): News {
  return { board, id: 0, cells: new Map(), clues: new Set(), lines: new Map() }
}

/** `at` is where the player's move is; without it (undo, start over) the board just changes. */
export function nextNews(news: News, level: Level, board: Board, at: Cell | null): News {
  const id = news.id + 1
  const grown = at ? growth(news.board, board, at) : new Map<number, Growth>()
  const cells = new Map(news.cells)
  for (let r = 0; r < board.h; r++) {
    for (let c = 0; c < board.w; c++) {
      const i = r * board.w + c
      const old = cellView(news.board, r, c)
      const now = cellView(board, r, c)
      if (JSON.stringify(old) === JSON.stringify(now)) continue
      const g = grown.get(i)
      if (at && (g || now.kind === 'x' || now.kind === 'unknownTrack')) cells.set(i, { id, growth: g })
      else cells.delete(i)
    }
  }
  const before = lineStates(level, news.board)
  const after = lineStates(level, board)
  const isNew = (line: string, was: Set<string>) => at !== null && !was.has(line)
  return {
    board,
    id,
    cells,
    clues: new Set([...after.done].filter((l) => news.clues.has(l) || isNew(l, before.done))),
    lines: new Map([...after.full].flatMap((l) => (isNew(l, before.full) ? [[l, id]] : news.lines.has(l) ? [[l, news.lines.get(l)!]] : []))),
  }
}

export function useNews(level: Level, board: Board, at: Cell | null): News {
  const [news, setNews] = useState(() => noNews(board))
  if (news.board === board) return news
  const next = nextNews(news, level, board, at)
  setNews(next)
  return next
}

/** The last few values, each with its own number, so quick ones can overlap on screen. Nulls are skipped. */
export function useRecent<T>(value: T | null, max = 4): { id: number; value: T }[] {
  const [state, setState] = useState({ value, list: value === null ? [] : [{ id: 0, value }], id: 0 })
  if (state.value === value) return state.list
  const id = state.id + 1
  const list = value === null ? state.list : [...state.list, { id, value }].slice(-max)
  setState({ value, list, id })
  return list
}
