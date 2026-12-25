import { weekday, type Day } from '../engine/calendar'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

const parts = (day: string) => day.split('-').map(Number) as [number, number, number]

/** "Friday 25 December" */
export const longDate = (day: Day): string => `${WEEKDAYS[weekday(day)]} ${parts(day)[2]} ${MONTHS[parts(day)[1] - 1]}`
/** "25 Dec" */
export const shortDate = (day: Day): string => `${parts(day)[2]} ${MONTHS[parts(day)[1] - 1]!.slice(0, 3)}`
/** "Fri 25 Dec" */
export const mediumDate = (day: Day): string => `${WEEKDAYS[weekday(day)]!.slice(0, 3)} ${shortDate(day)}`
/** "December 2026" */
export const monthName = (month: string): string => `${MONTHS[parts(month)[1] - 1]} ${parts(month)[0]}`

/** "5 hours", or "25 minutes" in the last hour. */
export function howLong(ms: number): string {
  const minutes = Math.max(1, Math.ceil(ms / 60_000))
  const [count, unit] = minutes < 60 ? [minutes, 'minute'] : [Math.round(minutes / 60), 'hour']
  return `${count} ${unit}${count === 1 ? '' : 's'}`
}

export const dayCount = (count: number): string => `${count} day${count === 1 ? '' : 's'}`
