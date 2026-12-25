import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fitView } from '../board/view'
import { dailyLevel, dailyOn, LAST_DAY } from '../data/daily'
import { LEVELS } from '../data/levels'
import { cellView } from '../engine/board'
import { createCheck } from '../engine/check'
import type { Level } from '../engine/level'
import { routeCells } from '../engine/route'
import { boardFromLevel } from '../engine/setup'
import { App } from './App'
import { finishTutorial, getSave, openLevel, pretendSolved, recordDaily, reloadSave } from './save'

/** Friday; the week started on the 7th. */
const TODAY = '2026-12-11'
const puzzle = (day: string) => dailyLevel(dailyOn(day)!)

/** Only the date is made up; time goes on as usual. */
const setTime = (day: string, time = '12:00') => vi.setSystemTime(new Date(`${day}T${time}:00`))

function open(path = '/') {
  cleanup()
  reloadSave()
  history.replaceState(null, '', path)
  return render(<App />)
}

const link = (name: string | RegExp) => screen.getByRole('link', { name })
const heading = (name: string) => screen.getByRole('heading', { name })
const button = (name: string | RegExp) => screen.getByRole<HTMLButtonElement>('button', { name })
const settle = () => act(() => new Promise((done) => setTimeout(done, 20)))
const card = () => document.querySelector<HTMLElement>('.daily-card')
const solve = (day: string, on = day, stars = 3) => {
  setTime(on)
  recordDaily(day, { stars, time: 60_000, score: 100, hints: 0, bestCombo: 0 })
}

function touch(level: Level, cells: { r: number; c: number }[]) {
  const board = document.querySelector<HTMLElement>('.game-board')!
  const view = fitView(level, { width: 390, height: 520 })
  const points = cells.map(({ r, c }) => ({ pointerId: 1, clientX: view.x + (c + 0.5) * view.cell, clientY: view.y + (r + 0.5) * view.cell }))
  fireEvent.pointerDown(board, points[0]!)
  for (const p of points.slice(1)) fireEvent.pointerMove(board, p)
  fireEvent.pointerUp(board, points.at(-1)!)
}
/** A cell without track. */
const emptyCell = (level: Level) =>
  [...Array(level.w * level.h).keys()]
    .map((i) => ({ r: Math.floor(i / level.w), c: i % level.w }))
    .find((cell) => !createCheck(level).track(cell) && cellView(boardFromLevel(level), cell.r, cell.c).kind === 'empty')!

beforeEach(() => {
  cleanup()
  vi.stubGlobal('__BUILD_INFO__', { version: '1.2.3', commit: 'a1b2c3d', pr: '1', context: 'deploy-preview', builtAt: '2026-12-21T14:03:00Z' })
  vi.useFakeTimers({ toFake: ['Date'] })
  setTime(TODAY)
  localStorage.clear()
  reloadSave()
  finishTutorial()
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('on Home', () => {
  /** The words on the big buttons: those of the daily puzzle and the levels. */
  const verbs = () => [...document.querySelectorAll('.daily-play strong, .home-buttons > a:first-child strong')].map((el) => el.textContent)

  it('comes first, with its kind, the streak and this week', () => {
    for (const day of ['2026-12-08', '2026-12-09', '2026-12-10']) solve(day)
    solve('2026-12-07', '2026-12-08')
    setTime(TODAY)
    open()
    expect(card()!.textContent).toContain('Blank map')
    expect(card()!.textContent).toMatch(/\d+×\d+ · Medium/)
    expect(screen.getByRole('img', { name: 'Streak: 3 days' }).querySelector('.flame.out')).toBeTruthy()
    expect([...document.querySelectorAll('.daily-week > span')].map((el) => el.className)).toEqual(['later', 'on', 'on', 'on', 'today', 'soon', 'soon'])
    expect(link('Play').getAttribute('href')).toBe(`/daily/${TODAY}`)
    // Only one big button.
    expect(document.querySelector('.big-button')).toBeNull()
  })

  it('makes way for the next level once it is solved', () => {
    pretendSolved(12)
    solve(TODAY, TODAY, 2)
    setTime(TODAY, '18:40')
    open()
    expect(card()!.textContent).toContain('Solved!')
    expect(card()!.textContent).toContain('Next one in 5 hours')
    expect(screen.getByRole('img', { name: 'Streak: 1 day' }).querySelector('.flame.out')).toBeNull()
    expect(screen.queryByRole('link', { name: 'Play' })).toBeNull()
    expect(document.querySelector('.big-button')!.textContent).toBe('Next levelLevel 13 · 9×9')
    cleanup()
    setTime(TODAY, '23:35')
    open()
    expect(card()!.textContent).toContain('Next one in 25 minutes')
  })

  it('never has the same word on two buttons', async () => {
    open()
    expect(verbs()).toEqual(['Play', 'Start'])
    pretendSolved(3)
    open()
    expect(verbs()).toEqual(['Play', 'Next level'])
    // A game of a level, and one of the daily puzzle.
    for (const [path, level] of [['/level/4', LEVELS[3]!], [`/daily/${TODAY}`, puzzle(TODAY)]] as const) {
      open(path)
      touch(level, [emptyCell(level)])
      await settle()
    }
    open()
    expect(verbs()).toEqual(['Resume', 'Continue'])
    solve(TODAY)
    open()
    expect(verbs()).toEqual(['Continue'])
  })

  it('is just a button for a new player, who starts with level 1', () => {
    localStorage.clear()
    open()
    expect(card()).toBeNull()
    expect(verbs()).toEqual(['Play'])
    expect(document.querySelector('.big-button')!.textContent).toContain('Level 1')
    expect(link('Daily puzzle').getAttribute('href')).toBe('/daily')
  })

  it('is just a button on dates without a puzzle', () => {
    for (const day of ['2026-11-30', '2030-01-01']) {
      setTime(day)
      open()
      expect(card()).toBeNull()
      expect(link('Daily puzzle')).toBeTruthy()
    }
    fireEvent.click(link('Daily puzzle'))
    // Everything up to the last one can still be played.
    expect(screen.getByRole('region', { name: /31 December/ })).toBeTruthy()
    expect(link('Play').getAttribute('href')).toBe(`/daily/${LAST_DAY}`)
  })

  it('has the new puzzle right after midnight', () => {
    vi.useRealTimers()
    vi.useFakeTimers()
    setTime(TODAY, '23:59')
    solve(TODAY, TODAY)
    setTime(TODAY, '23:59')
    open()
    expect(card()!.textContent).toContain('Next one in 1 minute')
    act(() => void vi.advanceTimersByTime(60_000))
    expect(card()!.textContent).toContain('Long haul')
    expect(link('Play').getAttribute('href')).toBe('/daily/2026-12-12')
  })
})

describe('playing', () => {
  const finish = (day: string) => {
    touch(puzzle(day), routeCells(puzzle(day)))
    fireEvent.click(button('Tap to skip'))
  }

  it('goes from Home to the puzzle and back, with a longer streak', async () => {
    solve('2026-12-10')
    setTime(TODAY)
    open()
    fireEvent.click(link('Play'))
    expect(heading('Blank map')).toBeTruthy()
    expect(screen.getByText(/^11 Dec · \d+×\d+ · Medium$/)).toBeTruthy()
    finish(TODAY)
    expect(screen.getByRole('dialog', { name: 'Solved' }).textContent).toContain('2 days in a row')
    expect(getSave().daily.solved[TODAY]).toMatchObject({ stars: 3, onDay: true })
    expect(getSave().levels).toEqual({})
    fireEvent.click(link('Home'))
    await waitFor(() => heading('Bracks'))
    expect(card()!.textContent).toContain('Solved!')
    expect(getSave().last).toBeNull()
  })

  it('goes on where it was after the app was closed', async () => {
    const level = puzzle(TODAY)
    open(`/daily/${TODAY}`)
    touch(level, [emptyCell(level)])
    await settle()
    open()
    expect(link(/^Resume/).textContent).toMatch(/^Resume0:0\d$/)
    fireEvent.click(link(/^Resume/))
    expect(document.querySelectorAll('[data-mark="x"]')).toHaveLength(1)
  })

  it('takes nothing from the levels: Continue still opens the same one', () => {
    pretendSolved(30)
    openLevel(LEVELS[30]!.id)
    open(`/daily/${TODAY}`)
    finish(TODAY)
    open()
    expect(link(/^Next level/).getAttribute('href')).toBe('/level/31')
  })

  it('does not open later dates, nor dates without a puzzle', () => {
    open('/daily/2026-12-12')
    expect(screen.getByText('This puzzle is not open yet.')).toBeTruthy()
    open('/daily/2026-11-30')
    expect(screen.getByText('There is no puzzle for this date.')).toBeTruthy()
    fireEvent.click(link('Daily puzzle'))
    expect(heading('December 2026')).toBeTruthy()
  })
})

describe('the calendar', () => {
  const numbers = () => [...document.querySelectorAll('.daily-numbers dd')].map((el) => el.textContent!.trim())

  it('shows how every day went, and plays an older one without changing the streak', async () => {
    for (const day of ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-10']) solve(day)
    solve('2026-12-04', '2026-12-05')
    setTime(TODAY)
    open()
    fireEvent.click(document.querySelector('.daily-about')!)
    expect(numbers()).toEqual(['1', '3', '5'])
    expect(button('Tuesday 1 December, Winding road, solved on the day').className).toContain('on')
    expect(button('Friday 4 December, Blank map, solved later').className).toContain('later')
    expect(document.querySelectorAll('.day')).toHaveLength(31)
    // Later dates are closed.
    expect(screen.queryByRole('button', { name: /12 December/ })).toBeNull()
    expect(button(/11 December/).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByText('Solve it today to make it 2 days in a row.')).toBeTruthy()

    fireEvent.click(button(/^Sunday 6 December/))
    expect(screen.getByText(/You can still earn stars here/)).toBeTruthy()
    fireEvent.click(link('Play'))
    expect(heading('Brain teaser')).toBeTruthy()
    const level = puzzle('2026-12-06')
    touch(level, routeCells(level))
    fireEvent.click(button('Tap to skip'))
    expect(screen.getByRole('dialog', { name: 'Solved' }).textContent).not.toContain('row')
    fireEvent.click(link('Calendar'))
    await waitFor(() => heading('December 2026'))
    // On the same date, now with a tick.
    expect(button('Sunday 6 December, Brain teaser, solved later').getAttribute('aria-pressed')).toBe('true')
    expect(numbers()).toEqual(['1', '3', '6'])
    expect(link('Replay')).toBeTruthy()
  })

  it('goes back to the first month, and no further than today', () => {
    setTime('2027-02-03')
    open('/daily')
    expect(heading('February 2027')).toBeTruthy()
    expect(button('Next month').disabled).toBe(true)
    fireEvent.click(button('Month before'))
    fireEvent.click(button('Month before'))
    expect(heading('December 2026')).toBeTruthy()
    expect(button('Month before').disabled).toBe(true)
    // 1 December 2026 is a Tuesday: one empty place before it.
    expect(document.querySelectorAll('.daily-grid > span:not(.day)')).toHaveLength(1)
  })
})

it('has a place in Your stats', () => {
  for (const day of ['2026-12-09', '2026-12-10']) solve(day)
  setTime(TODAY)
  open('/stats')
  const rows = [...heading('Daily puzzles').nextElementSibling!.children].map((el) => el.textContent!.replace(/\s+/g, ' ').trim())
  expect(rows).toEqual(['Solved2', 'Stars 6', 'Streak2 days', 'Best streak2 days'])
})
