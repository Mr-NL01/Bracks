import { reveal } from '../engine/assist'
import { cellView, type Board } from '../engine/board'
import type { Cell, Game } from '../engine/game'
import type { Level } from '../engine/level'
import { boardFromLevel } from '../engine/setup'
import { findHint, type Hint } from '../solver/hint'

/** The hints of one game (SPEC §5). `spend` pays a ticket, or says that there is none. */
export interface Hints {
  /** The next step on the board as it is now. Null without a ticket. The same hint again is free. */
  smart(): Hint | null
  /** Whether the hint for this board is paid for already. */
  paid(): boolean
  apply(hint: Hint): void
  /** Fills in one open cell. False if this cell can't be picked, or without a ticket. */
  reveal(cell: Cell): boolean
}

export function createHints(game: Game, level: Level, spend: () => boolean): Hints {
  let last: { board: Board; hint: Hint } | null = null
  const paid = () => last?.board === game.board
  return {
    paid,
    smart() {
      if (last && paid()) return last.hint
      const hint = findHint(level, game.board)
      if (!hint || !spend()) return null
      last = { board: game.board, hint }
      game.countHint()
      return hint
    },
    apply(hint) {
      game.assist(hint.result, hint.focus ?? hint.cells[0]!)
    },
    reveal(cell) {
      // An X or a whole piece can't be picked: "nothing to do here" would tell that it is right.
      const { kind } = cellView(game.board, cell.r, cell.c)
      if (kind === 'x' || kind === 'piece') return false
      const next = reveal(game.board, boardFromLevel(level, { solved: true }), cell)
      if (!next || !spend()) return false
      game.countHint()
      game.assist(next, cell)
      return true
    },
  }
}
