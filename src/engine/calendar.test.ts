import { describe, expect, it } from 'vitest'
import { addDays, addMonths, dayOf, daysBetween, daysOfMonth, monthOf, streak, untilMidnight, weekday, weekOf } from './calendar'

describe('dates', () => {
  it('uses the date of the phone', () => {
    expect(dayOf(new Date(2026, 11, 5, 23, 59))).toBe('2026-12-05')
    expect(dayOf(new Date(2026, 11, 6, 0, 0))).toBe('2026-12-06')
    expect(untilMidnight(new Date(2026, 11, 31, 22, 30))).toBe(90 * 60_000)
  })

  it('counts over months, years and leap days', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29')
    expect(addMonths('2026-12', 1)).toBe('2027-01')
    expect(addMonths('2027-01', -1)).toBe('2026-12')
    expect(monthOf('2027-01-31')).toBe('2027-01')
    expect(daysOfMonth('2027-02')).toHaveLength(28)
    expect(daysOfMonth('2026-12').at(-1)).toBe('2026-12-31')
    expect(daysBetween('2026-12-30', '2027-01-02')).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'])
    // The clock changes here in Europe and in America: still one day each.
    expect(new Set(daysBetween('2027-03-01', '2027-04-10')).size).toBe(41)
  })

  it('starts the week on Monday', () => {
    // 1 December 2026 is a Tuesday.
    expect(weekday('2026-12-01')).toBe(1)
    expect(weekday('2026-12-06')).toBe(6)
    expect(weekOf('2026-12-06')[0]).toBe('2026-11-30')
    expect(weekOf('2026-11-30').at(-1)).toBe('2026-12-06')
  })
})

describe('streak', () => {
  const week = daysBetween('2026-12-07', '2026-12-13')

  it('is none without any day', () => {
    expect(streak([], '2026-12-13')).toEqual({ now: 0, best: 0 })
  })

  it('goes on until the end of the next day', () => {
    expect(streak(week, '2026-12-13').now).toBe(7)
    expect(streak(week, '2026-12-14').now).toBe(7)
    expect(streak(week, '2026-12-15')).toEqual({ now: 0, best: 7 })
  })

  it('starts again after a day that was missed, and remembers the best one', () => {
    const days = [...week, '2026-12-15', '2026-12-16']
    expect(streak([...days].reverse(), '2026-12-16')).toEqual({ now: 2, best: 7 })
    // Over the new year.
    expect(streak(daysBetween('2026-12-20', '2027-01-08'), '2027-01-08')).toEqual({ now: 20, best: 20 })
  })
})
