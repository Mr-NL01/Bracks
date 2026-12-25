import type { Day } from '../engine/calendar'
import type { Level } from '../engine/level'
import { unpackLevel } from '../engine/packed'
import raw from './daily.json'
import { kindOf, type DailyKind } from './dailyKinds'

/**
 * The daily puzzles (SPEC §6.5), one line of text per date: kind, size, and the level as in packs.json.
 * Made in advance by `npm run daily`, so they are the same for everybody and need no internet.
 */
const LINES = raw as Record<Day, string>

/** Every date with a puzzle, without gaps. */
export const DAILY_DAYS = Object.keys(LINES)
export const FIRST_DAY = DAILY_DAYS[0]!
export const LAST_DAY = DAILY_DAYS.at(-1)!

/** The puzzle of one date. */
export interface Daily {
  day: Day
  kind: DailyKind
  w: number
  h: number
}

/** Undefined for a date without a puzzle. */
export function dailyOn(day: Day): Daily | undefined {
  const [key = '', size = ''] = LINES[day]?.split(' ', 2) ?? []
  const kind = kindOf(key)
  const [w, h] = size.split('x').map(Number)
  return kind && w && h ? { day, kind, w, h } : undefined
}

const unpacked = new Map<Day, Level>()

/** The level itself; always the same object for the same date. */
export function dailyLevel({ day, w, h }: Daily): Level {
  let level = unpacked.get(day)
  if (!level) {
    level = unpackLevel(w, h, LINES[day]!.split(' ').slice(2).join(' '))
    unpacked.set(day, level)
  }
  return level
}
