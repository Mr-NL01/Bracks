import type { Level } from '../engine/level'
import raw from './levels.json'

/** The levels of the game, in order (SPEC §6.1). Made by `npm run levels`. */
export const LEVELS = raw as Level[]

/** Each pack is one page of the level grid (SPEC §6.3) and has its own colour. */
export const PACK_SIZE = 25
export const PACKS = ['Meadow', 'Valley', 'Harbour', 'Night']

/** Pack 1 to 4 of a level number. */
export const packOf = (number: number) => Math.ceil(number / PACK_SIZE)
