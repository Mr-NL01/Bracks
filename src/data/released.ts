import type { Day } from '../engine/calendar'
import type { Level } from '../engine/level'
import { dailyLevel, dailyOn } from './daily'

/**
 * Tells whether a level is still exactly the same. Players keep their stars and unfinished games by level,
 * so a released level never changes or moves (SPEC §11); `released.json` has the marks of all of them,
 * per pack, and of the daily puzzles by date (none before the first release).
 */
export function mark({ id, w, h, entry, exit, givens, solution }: Level): string {
  let hash = 0x811c9dc5
  for (const char of JSON.stringify([w, h, entry, exit, givens, solution])) {
    hash = Math.imul(hash ^ char.charCodeAt(0), 0x01000193)
  }
  return `${id} ${(hash >>> 0).toString(16).padStart(8, '0')}`
}

/** The same for the daily puzzle of a date: the date comes first. */
export const dailyMark = (day: Day): string => `${day} ${mark(dailyLevel(dailyOn(day)!))}`
