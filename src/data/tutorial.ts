import type { LineRef } from '../solver/techniques'

/**
 * The tutorial (SPEC §6.1): what the first three levels show before the player goes on alone. Belongs to
 * exactly these levels; `tutorial.test.ts` checks every step against their solutions.
 */
export interface TutorialStep {
  text: string
  /**
   * What the player does here; without it, there is a button to go on.
   * tap: one X · double: a `?` · cross: a slide of X marks · lay: a slide that lays track
   */
  move?: 'tap' | 'double' | 'cross' | 'lay'
  /** The cells the finger goes through, as [row, column] from 0. */
  path?: [number, number][]
  /** The row or column it is about. */
  line?: LineRef
  /** Cells to point out when there is nothing to do. */
  cells?: [number, number][]
  button?: string
}

const row = (index: number): LineRef => ({ kind: 'row', index })
const column = (index: number): LineRef => ({ kind: 'column', index })

export const TUTORIAL: Record<string, TutorialStep[]> = {
  // Level 1: what the numbers mean.
  '8x8-10006': [
    { text: 'Build one railway between these two openings. Some pieces are already there.', cells: [[0, 1], [3, 7]] },
    { text: 'The number tells how many cells in the row have track. This row needs 1, and it has 1: the number is green.', line: row(0) },
    { text: 'So the other cells are empty. Tap this one to cross it off.', move: 'tap', path: [[0, 0]], line: row(0) },
    {
      text: 'Slide to cross off the rest in one go.',
      move: 'cross',
      path: [[0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7]],
      line: row(0),
    },
    { text: 'Now the track can only go down. Start on the track and slide to lay it.', move: 'lay', path: [[0, 1], [1, 1], [2, 1]] },
    { text: 'The numbers above the board work the same way, for columns. Now finish the railway!', button: 'Play' },
  ],
  // Level 2: as many open cells as the number still needs.
  '8x8-10004': [
    {
      text: 'A 0 means no track at all. Slide to cross off this column.',
      move: 'cross',
      path: [[0, 7], [1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7], [7, 7]],
      line: column(7),
    },
    {
      text: 'This row needs 7, and only 7 cells are left. So they all have track! Double tap to mark this one.',
      move: 'double',
      path: [[3, 0]],
      line: row(3),
    },
    { text: 'And this one. The ? means: track, but which way is not known yet.', move: 'double', path: [[3, 1]], line: row(3) },
    { text: 'This number is green, so the row is full. Cross off these cells.', move: 'cross', path: [[2, 0], [2, 1], [2, 2]], line: row(2) },
    { text: 'Now this corner can only go right and down. Slide through it to lay the track.', move: 'lay', path: [[3, 1], [3, 0], [4, 0]] },
    { text: 'Look for full rows and for rows that need every cell that is left. Finish the railway!', button: 'Play' },
  ],
  // Level 3: every piece has two ends.
  '8x8-10001': [
    {
      text: 'Track needs a way in and a way out. This corner has only one opening, so it is empty. Tap it.',
      move: 'tap',
      path: [[0, 7]],
      line: column(7),
    },
    {
      text: 'Now this column needs every cell that is left. Slide from the opening to lay the track.',
      move: 'lay',
      path: [[7, 6], [7, 7], [6, 7], [5, 7]],
      line: column(7),
    },
    { text: 'Track in the right cell can still be connected the wrong way. Just slide again to change it.' },
    { text: 'Placing a track in a wrong cell costs a heart. In these first three levels you get new ones when they are gone.' },
    { text: 'Stuck? The Hint button shows the next step, and why. In these first three levels it is free. Good luck!', button: 'Play' },
  ],
}

export const TUTORIAL_LEVELS = Object.keys(TUTORIAL)

/** Short texts for a player who makes no move for a while in these levels (SPEC §6.1, `src/board/coach.ts`). */
export const COACH = {
  /** First only where to look. */
  lookLine: ({ kind }: LineRef) => `Have a look at this ${kind}.`,
  lookCell: 'Have a look here.',
  /** Then why. */
  zero: 'A 0 means no track at all.',
  full: 'This number is green, so the rest is empty.',
  needsAll: (n: number) => `It needs ${n} more, and only ${n} cell${n === 1 ? ' is' : 's are'} left.`,
  oneWay: 'The track can only go this way.',
  thisWay: 'The track goes this way.',
  closed: 'Track can’t go in and out here.',
  empty: 'This cell is empty.',
  track: 'There is track in this cell.',
  wrongCross: 'This cross hides a piece of track.',
  wrongWay: 'The track goes another way here.',
  /** And what to do. */
  action: { tap: 'Tap to cross it off.', double: 'Double tap to mark track.', cross: 'Slide to cross it off.', lay: 'Slide to lay the track.' },
  uncross: 'Tap to take it away.',
  change: 'Slide through it again to change it.',
}
