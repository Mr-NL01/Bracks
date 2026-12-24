import { cloneBoard, createBoard, type Board } from './board'

/** A game in progress, small enough to save after every move (SPEC §11). */
export interface SavedGame {
  /** Every edge and then every mark, one digit each. */
  board: string
  /** For undo: per move the changes back to the board before it, as place, value, place, value, ... */
  past: number[][]
  hearts: number
  mistakes: number
  /** Missing in games saved before there were hints. */
  hints?: number
  keptGoing: boolean
  points: number
  bestCombo: number
  /** Cells that have given points already. */
  scored: number[]
  /** Play time in milliseconds. */
  elapsed: number
}

export function packBoard({ edges, marks }: Board): string {
  return `${edges.join('')}${marks.join('')}`
}

/** What to change in `from` to get `to`. */
export function changes(from: Board, to: Board): number[] {
  const a = packBoard(from)
  const b = packBoard(to)
  const list: number[] = []
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) list.push(i, Number(b[i]))
  return list
}

function set(b: Board, place: number, value: number): void {
  const size = b.edges.length + b.marks.length
  if (!Number.isInteger(place) || place < 0 || place >= size || ![0, 1, 2].includes(value)) throw new Error('bad saved board')
  if (place < b.edges.length) b.edges[place] = value
  else b.marks[place - b.edges.length] = value
}

/** The board and the boards before it. Null if they don't fit a level of this size. */
export function unpackBoards(w: number, h: number, saved: SavedGame): { board: Board; past: Board[] } | null {
  try {
    const board = createBoard(w, h)
    if (saved.board.length !== board.edges.length + board.marks.length) return null
    for (let i = 0; i < saved.board.length; i++) set(board, i, Number(saved.board[i]))
    const past: Board[] = []
    for (const step of [...saved.past].reverse()) {
      const before = cloneBoard(past[0] ?? board)
      for (let i = 0; i < step.length; i += 2) set(before, step[i]!, step[i + 1]!)
      past.unshift(before)
    }
    return { board, past }
  } catch {
    return null
  }
}
