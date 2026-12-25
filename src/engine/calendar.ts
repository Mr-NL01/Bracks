/** A date on the calendar, as "2026-12-25": sorts and compares as text, and has no time zone. */
export type Day = string

const DAY_MS = 86_400_000
const two = (n: number) => String(n).padStart(2, '0')

/** The date that a phone shows at this moment. */
export const dayOf = (at: Date): Day => `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`

const number = (day: Day) => Date.parse(`${day}T00:00:00Z`) / DAY_MS
const fromNumber = (n: number): Day => new Date(n * DAY_MS).toISOString().slice(0, 10)

export const addDays = (day: Day, count: number): Day => fromNumber(number(day) + count)

/** 0 is Monday, 6 is Sunday. */
export const weekday = (day: Day): number => (((number(day) + 3) % 7) + 7) % 7

/** All dates from the first up to and including the last. */
export const daysBetween = (first: Day, last: Day): Day[] => Array.from({ length: Math.max(0, number(last) - number(first) + 1) }, (_, i) => addDays(first, i))

/** Monday to Sunday of the week with this date. */
export const weekOf = (day: Day): Day[] => daysBetween(addDays(day, -weekday(day)), addDays(day, 6 - weekday(day)))

/** "2026-12" */
export const monthOf = (day: Day): string => day.slice(0, 7)

/** The month `count` months later, or earlier when it is negative. */
export function addMonths(month: string, count: number): string {
  const [y, m] = month.split('-').map(Number) as [number, number]
  const at = y * 12 + m - 1 + count
  return `${Math.floor(at / 12)}-${two((at % 12) + 1)}`
}

/** All dates of a month. */
export const daysOfMonth = (month: string): Day[] => daysBetween(`${month}-01`, addDays(`${addMonths(month, 1)}-01`, -1))

/** From this moment until the next midnight on this phone, in milliseconds. */
export const untilMidnight = (at: Date): number => new Date(at.getFullYear(), at.getMonth(), at.getDate() + 1).getTime() - at.getTime()

/**
 * How many days in a row: up to today, or up to yesterday as long as today is still open; and the most so far.
 */
export function streak(days: Iterable<Day>, today: Day): { now: number; best: number } {
  const done = new Set(days)
  let best = 0
  let run = 0
  let before = ''
  for (const day of [...done].sort()) {
    run = before !== '' && addDays(before, 1) === day ? run + 1 : 1
    best = Math.max(best, run)
    before = day
  }
  let now = 0
  for (let day = done.has(today) ? today : addDays(today, -1); done.has(day); day = addDays(day, -1)) now++
  return { now, best }
}
