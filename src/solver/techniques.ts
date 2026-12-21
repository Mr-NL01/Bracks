import type { Side } from '../engine/pieces'

/**
 * The human techniques T1–T9 (SPEC §7.4) with their player-facing texts.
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

export type Tier = 1 | 2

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
}
