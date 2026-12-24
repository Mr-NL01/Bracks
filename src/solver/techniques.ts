import type { Side } from '../engine/pieces'

/**
 * The human techniques T1–T12 (SPEC §7.4) with their player-facing texts.
 * These texts become the Smart Hint cards, so all wording lives in this file.
 */
export type TechniqueId =
  | 'zeroLine'
  | 'lineFull'
  | 'lineNeedsAll'
  | 'forced'
  | 'border'
  | 'deadEnd'
  | 'cornerCell'
  | 'noLoops'
  | 'noEarlyFinish'
  | 'parity'
  | 'lineBudget'
  | 'lookAhead'

export type Tier = 1 | 2 | 3 | 4

export const TECHNIQUES: Record<TechniqueId, { code: string; title: string; tier: Tier }> = {
  zeroLine: { code: 'T3', title: 'Zero line', tier: 1 },
  lineFull: { code: 'T1', title: 'Line is full', tier: 1 },
  lineNeedsAll: { code: 'T2', title: 'Line needs all', tier: 1 },
  forced: { code: 'T5', title: 'Only one way to go', tier: 1 },
  border: { code: 'T6', title: 'Edge of the board', tier: 1 },
  deadEnd: { code: 'T4', title: 'Only one opening', tier: 1 },
  cornerCell: { code: 'T7', title: 'Two ways, use both', tier: 2 },
  noLoops: { code: 'T8', title: 'No loops', tier: 2 },
  noEarlyFinish: { code: 'T9', title: 'Not finished yet', tier: 2 },
  parity: { code: 'T10', title: 'Count the crossings', tier: 3 },
  lineBudget: { code: 'T11', title: 'Not enough left', tier: 3 },
  lookAhead: { code: 'T12', title: 'Think ahead', tier: 4 },
}

const SIDE_WORD: Record<Side, string> = { N: 'up', E: 'right', S: 'down', W: 'left' }

const cells = (n: number) => `${n} track cell${n === 1 ? '' : 's'}`

export interface LineRef {
  kind: 'row' | 'column'
  index: number
}

const lineName = (line: LineRef) => `${line.kind === 'row' ? 'Row' : 'Column'} ${line.index + 1}`

export const explain = {
  zeroLine: (line: LineRef) => `${lineName(line)} has a 0, so the whole ${line.kind} is empty.`,
  lineFull: (line: LineRef, clue: number) =>
    `${lineName(line)} needs ${cells(clue)} and already has ${clue === 1 ? 'it' : 'them all'}. The rest of the ${line.kind} is empty.`,
  lineNeedsAll: (line: LineRef, needed: number) =>
    needed === 1
      ? `${lineName(line)} still needs 1 track cell and has only 1 open cell left. It must be track.`
      : `${lineName(line)} still needs ${cells(needed)} and has exactly ${needed} open cells left. They must all be track.`,
  forced: (to: Side) => `The track must continue, and every other side of this cell is closed. It goes ${SIDE_WORD[to]}.`,
  border: (to: Side) => `The track can't leave the board here, so the only way on is ${SIDE_WORD[to]}.`,
  deadEnd: (openings: number) =>
    openings === 0
      ? 'This cell is closed on every side, so no track can pass through it.'
      : 'This cell has only one opening. Track needs a way in and a way out, so it must be empty.',
  cornerCell: (a: Side, b: Side) =>
    `This cell has track, and only two sides are open. The track must use both: ${SIDE_WORD[a]} and ${SIDE_WORD[b]}.`,
  /** T8 and T9: sides that would close a loop, sides that would finish too early, and the way that is left. */
  join: (loops: Side[], early: Side[], to: Side) => {
    const words = (sides: Side[]) => sides.map((s) => SIDE_WORD[s]).join(' or ')
    const parts: string[] = []
    if (loops.length > 0) parts.push(`Going ${words(loops)} would join this track to its own other end and make a loop.`)
    if (early.length > 0) parts.push(`Going ${words(early)} would connect the entrance to the exit before all the numbers are met.`)
    return `${parts.join(' ')} It must go ${SIDE_WORD[to]}.`
  },
  /** T10. `cut` is the line in the grid just before row or column `index`. */
  parity: (cut: LineRef, odd: boolean, crossings: number, mustCross: boolean) => {
    const { kind, index } = cut
    const ends = odd ? 'on different sides' : 'on the same side'
    const count = crossings === 0 ? 'no crossings' : crossings === 1 ? '1 crossing' : `${crossings} crossings`
    return (
      `Look at the line between ${kind}s ${index} and ${index + 1}. The entrance and exit are ${ends} of it, ` +
      `so the track crosses it an ${odd ? 'odd' : 'even'} number of times. There ${crossings === 1 ? 'is' : 'are'} ${count} so far ` +
      `and only one open spot left, so the track ${mustCross ? 'must cross there.' : "can't cross there. That settles the highlighted cells."}`
    )
  },
  /** T11, for a track cell. */
  lineBudget: (line: LineRef, needed: number, sure: Side[]) =>
    `${lineName(line)} can take only ${needed} more track cell${needed === 1 ? '' : 's'}. ` +
    `Every way through this cell that fits goes ${sure.map((s) => SIDE_WORD[s]).join(' and ')}.`,
  /** T11, for an open cell that no route fits through. */
  lineBudgetEmpty: (line: LineRef, needed: number) =>
    `${lineName(line)} can take only ${needed} more track cell${needed === 1 ? '' : 's'}. Every way through this cell needs too much track, so it must be empty.`,
  /** T12. `conflict` is one of the texts below. */
  lookAhead: (idea: 'track' | 'x' | Side, steps: number, conflict: string) => {
    const what = idea === 'track' ? 'this cell had track' : idea === 'x' ? 'this cell were empty' : `the track went ${SIDE_WORD[idea]} here`
    const after = steps === 0 ? 'Right away' : steps === 1 ? 'One step later' : `${steps} steps later`
    return `Suppose ${what}. ${after}, ${conflict}. So that can't be right.`
  },
}

/** What goes wrong in a dead position, worded to follow "Right away, ...". */
export const conflictText = {
  tooMany: (line: LineRef) => `${lineName(line).toLowerCase()} would have too much track`,
  tooFew: (line: LineRef) => `${lineName(line).toLowerCase()} could no longer get enough track`,
  stuck: (r: number, c: number) => `the track in row ${r + 1}, column ${c + 1} would be stuck`,
  branch: (r: number, c: number) => `the track in row ${r + 1}, column ${c + 1} would split`,
  loop: () => 'the track would have nowhere to go without a loop or an early finish',
  crossings: () => 'the track would cross a line the wrong number of times',
}

/** Smart Hint texts that are not one single technique (SPEC §5). */
export const hintText = {
  wrong: (crosses: number, connections: number) => {
    const parts: string[] = []
    if (crosses === 1) parts.push('This cross is in the wrong place: the cell has track.')
    if (crosses > 1) parts.push(`These ${crosses} crosses are in the wrong place: the cells have track.`)
    if (connections === 1) parts.push('Two of these cells are connected, but the track goes another way.')
    if (connections > 1) parts.push(`${connections} connections here are wrong: the track goes another way.`)
    return { title: 'Something is not right', text: parts.join(' ') }
  },
  /** Comes after the text of a step when the player left cells open in full lines. */
  fullLines: 'The grey crosses are empty cells: a green number means that line is full.',
  ways: (count: number) => `From the outlined cell the track can go only one way, ${count} times in a row: every other side is closed.`,
  deadEnds: (count: number) =>
    `Track needs a way in and a way out. These ${count} cells don't have two openings left, so they must be empty.`,
  answer: { title: 'A tricky one', text: 'There is no simple reason for this one, but this is the track that belongs here.' },
}
