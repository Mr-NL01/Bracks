import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { pathCells } from '../board/guide'
import { fitView } from '../board/view'
import { GUIDE, MOTION } from '../data/config'
import { LEVELS } from '../data/levels'
import { COACH, TUTORIAL } from '../data/tutorial'
import { cellView } from '../engine/board'
import { createCheck } from '../engine/check'
import type { Level } from '../engine/level'
import { routeCells } from '../engine/route'
import { boardFromLevel } from '../engine/setup'
import html from '../../index.html?raw'
import { DEFAULT_ENDLESS } from '../generator/endless'
import { App } from './App'
import { makeBackup } from './backup'
import { changeSettings, finishTutorial, getSave, pretendSolved, reloadSave, skipTutorial, ticketCount } from './save'

/** Opens the app at an address, as if the phone starts it: only the storage is left. */
function open(path = '/') {
  cleanup()
  reloadSave()
  history.replaceState(null, '', path)
  return render(<App />)
}

function phone(reduce: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: reduce && query.includes('reduced-motion'), addEventListener: () => {}, removeEventListener: () => {} }))
}

beforeEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.stubGlobal('__BUILD_INFO__', { version: '1.2.3', commit: 'a1b2c3d', pr: '1', context: 'deploy-preview', builtAt: '2026-12-21T14:03:00Z' })
  localStorage.clear()
  reloadSave()
  // The tutorial has its own tests.
  finishTutorial()
})

const link = (name: string | RegExp) => screen.getByRole('link', { name })
const heading = (name: string) => screen.getByRole('heading', { name })
const settle = () => act(() => new Promise((done) => setTimeout(done, 20)))

function touch(level: Level, cells: { r: number; c: number }[]) {
  const board = document.querySelector<HTMLElement>('.game-board')!
  const view = fitView(level, { width: 390, height: 520 })
  const points = cells.map(({ r, c }) => ({ pointerId: 1, clientX: view.x + (c + 0.5) * view.cell, clientY: view.y + (r + 0.5) * view.cell }))
  fireEvent.pointerDown(board, points[0]!)
  for (const p of points.slice(1)) fireEvent.pointerMove(board, p)
  fireEvent.pointerUp(board, points.at(-1)!)
}

describe('home', () => {
  it('starts with level 1, and later goes to the next one', () => {
    localStorage.clear()
    open()
    expect(heading('Bracks')).toBeTruthy()
    expect(link(/^Play/).getAttribute('href')).toBe('/level/1')
    act(() => pretendSolved(30))
    expect(link(/^Next level/).textContent).toContain('Level 31')
    // After the Journey come the packs per size.
    act(() => pretendSolved(100))
    expect(link(/^Next level/).getAttribute('href')).toBe('/level/8x8/1')
    expect(link(/^Next level/).textContent).toContain('Level 1 · 8×8 · Easy')
  })

  it('goes to the levels and back without loading a page', async () => {
    open()
    fireEvent.click(link('Levels'))
    expect(heading('Levels')).toBeTruthy()
    fireEvent.click(link('Back'))
    await waitFor(() => heading('Bracks'))
    expect(location.pathname).toBe('/')
  })
})

describe('level menu', () => {
  it('shows every pack and how much of it is solved', () => {
    pretendSolved(30)
    const { container } = open('/levels')
    expect(container.querySelectorAll('.pack-row')).toHaveLength(14)
    expect(link('Meadow, 25 of 25 solved').getAttribute('href')).toBe('/levels/journey?page=1')
    expect(link('Valley, 5 of 25 solved').getAttribute('href')).toBe('/levels/journey?page=2')
    expect(link('12×16, 0 of 100 solved').getAttribute('href')).toBe('/levels/12x16')
  })

  it('opens a pack, plays a level in it, and comes back the same way', async () => {
    open('/levels')
    fireEvent.click(link(/^Harbour/))
    expect(heading('Journey')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Harbour' }).getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(link('Back'))
    await waitFor(() => heading('Levels'))
    fireEvent.click(link(/^10×14/))
    expect(heading('10×14')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Easy' }).getAttribute('aria-pressed')).toBe('true')
    // Every difficulty is open.
    fireEvent.click(link('Level 26, not solved yet'))
    expect(heading('Level 26')).toBeTruthy()
    expect(screen.getByText('10×14 · Medium')).toBeTruthy()
    fireEvent.click(link('Back'))
    await waitFor(() => heading('10×14'))
    // On the page of that level.
    expect(screen.getByRole('button', { name: 'Medium' }).getAttribute('aria-pressed')).toBe('true')
    open()
    // Opened, but without a move.
    expect(link(/Level 26 · 10×14 · Medium$/).getAttribute('href')).toBe('/level/10x14/26')
  })
})

describe('level grid', () => {
  it('shows stars, best times, the next level and locks', () => {
    pretendSolved(30)
    const { container } = open('/levels/journey')
    expect(container.querySelectorAll('.tile')).toHaveLength(100)
    expect(link('Level 1, 3 of 3 stars, best time 0:45').getAttribute('href')).toBe('/level/1')
    // One on every page that is not finished.
    expect(container.querySelectorAll('.tile.next')).toHaveLength(3)
    expect(link('Level 31, not solved yet').className).toContain('next')
    expect(screen.getByRole('img', { name: 'Level 32, locked' })).toBeTruthy()
    // It opens at the pack with that level.
    expect(screen.getByRole('button', { name: 'Valley' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('img', { name: /of 75 stars/ })).toBeTruthy()
  })

  it('does not open a locked level', () => {
    open('/level/2')
    expect(screen.getByText('Level 2 is still locked.')).toBeTruthy()
    open('/level/8x12/27')
    expect(screen.getByText('Level 27 is still locked.')).toBeTruthy()
    for (const path of ['/level/101', '/level/12x16/0']) {
      open(path)
      expect(screen.getByText('This level does not exist.')).toBeTruthy()
    }
    // An unknown pack: Home.
    open('/levels/7x7')
    expect(heading('Bracks')).toBeTruthy()
  })
})

describe('playing', () => {
  // Level 4: hearts come back in the first three.
  const fourth = LEVELS[3]!
  const level = LEVELS[0]!
  const start = boardFromLevel(fourth)
  const cells = Array.from({ length: fourth.w * fourth.h }, (_, i) => ({ r: Math.floor(i / fourth.w), c: i % fourth.w }))
  const wrong = cells.filter((cell) => !createCheck(fourth).track(cell) && cellView(start, cell.r, cell.c).kind === 'empty')

  it('goes on where it was after the app was closed', async () => {
    pretendSolved(3)
    const { container } = open('/level/4')
    touch(fourth, [wrong[0]!])
    // Track where it doesn't belong: a heart lost.
    touch(fourth, [wrong[1]!])
    touch(fourth, [wrong[1]!])
    await settle()
    const marks = () => document.querySelectorAll('[data-mark="x"]').length
    const hearts = () => screen.getByRole('img', { name: /hearts/ }).getAttribute('aria-label')
    expect(hearts()).toBe('2 of 3 hearts')
    const before = marks()
    expect(before).toBeGreaterThan(0)
    expect(container.querySelector('.game')!.className).toContain('opening')

    open()
    fireEvent.click(link(/^Continue/))
    expect(heading('Level 4')).toBeTruthy()
    expect(hearts()).toBe('2 of 3 hearts')
    expect(marks()).toBe(before)
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Undo' }).disabled).toBe(false)
  })

  it('gives new hearts in the first levels when the last one is gone', async () => {
    const { container } = open('/level/1')
    const open1 = boardFromLevel(level)
    const empty = cells.filter((cell) => !createCheck(level).track(cell) && cellView(open1, cell.r, cell.c).kind === 'empty')
    const hearts = () => screen.getByRole('img', { name: /hearts/ }).getAttribute('aria-label')
    for (const [i, cell] of empty.slice(0, 3).entries()) {
      touch(level, [cell])
      touch(level, [cell])
      expect(hearts()).toBe(`${2 - i} of 3 hearts`)
      // The X of the mistake is red once; put there again, it is an ordinary one.
      const red = () => container.querySelectorAll('.mistake-cross').length
      expect(red()).toBe(1)
      for (const marks of [0, 1]) {
        // Not a double tap.
        await act(() => new Promise((done) => setTimeout(done, 400)))
        touch(level, [cell])
        expect(container.querySelectorAll('[data-mark="x"]')).toHaveLength(i + marks)
        expect(red()).toBe(0)
      }
    }
    await act(() => new Promise((done) => setTimeout(done, MOTION.refill)))
    expect(hearts()).toBe('3 of 3 hearts')
    expect(screen.getByText('Three new hearts!')).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('keeps the result, opens the next level, and compares the time on a replay', () => {
    open('/level/1')
    const solve = () => {
      touch(level, routeCells(level))
      fireEvent.click(screen.getByRole('button', { name: 'Tap to skip' }))
    }
    solve()
    expect(document.querySelector('.stats-best')).toBeNull()
    expect(getSave().levels[level.id]).toMatchObject({ stars: 3 })
    expect(getSave().games).toEqual({})
    fireEvent.click(screen.getByRole('button', { name: 'Replay' }))
    solve()
    expect(document.querySelector('.stats-best')!.textContent).toMatch(/^Best 0:0\d$/)
    fireEvent.click(link('Levels'))
    expect(link('Level 2, not solved yet')).toBeTruthy()
  })
})

describe('tutorial', () => {
  const level = LEVELS[0]!
  const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name })
  const pause = () => act(() => new Promise((done) => setTimeout(done, GUIDE.pause + 50)))
  const guide = () => screen.queryByRole('region', { name: 'Tutorial' })
  const text = () => guide()!.querySelector('p')!.textContent

  it('goes step by step, and on where it was after closing the app', async () => {
    localStorage.clear()
    open('/level/1')
    const steps = TUTORIAL[level.id]!
    expect(text()).toBe(steps[0]!.text)
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull()
    fireEvent.click(button('Next'))
    fireEvent.click(button('Next'))
    // Another cell than the one it is about does nothing.
    touch(level, [{ r: 4, c: 4 }])
    expect(text()).toBe(steps[2]!.text)
    touch(level, [{ r: 0, c: 0 }])
    await pause()
    expect(text()).toBe(steps[3]!.text)

    open('/level/1')
    expect(text()).toBe(steps[3]!.text)
    touch(level, pathCells(steps[3]!))
    await pause()
    touch(level, pathCells(steps[4]!))
    await pause()
    fireEvent.click(button('Play'))
    expect(guide()).toBeNull()
    expect(button('Undo')).toBeTruthy()
    open('/level/1')
    expect(guide()).toBeNull()
  })

  it('can be skipped, and played again from the settings', async () => {
    localStorage.clear()
    open('/level/1')
    fireEvent.click(button('Skip tutorial'))
    expect(guide()).toBeNull()
    expect(getSave().taught).toHaveLength(3)
    open('/settings')
    fireEvent.click(button('Play the tutorial again'))
    await waitFor(() => heading('Level 1'))
    expect(guide()).toBeTruthy()
  })

  it('does not bother players who already solved these levels', () => {
    localStorage.setItem('bracks', JSON.stringify({ levels: { [level.id]: { stars: 3, bestTimeMs: 1000, bestScore: 1 } } }))
    open('/level/1')
    expect(guide()).toBeNull()
    open('/level/2')
    expect(guide()).toBeTruthy()
  })
})

describe('hints', () => {
  // Level 4: hints are free in the first three.
  const level = LEVELS[3]!
  const button = (name: string | RegExp) => screen.getByRole<HTMLButtonElement>('button', { name })
  const click = (name: string | RegExp) => fireEvent.click(button(name))
  const tickets = () => button(/^Hint/).querySelector('.tickets')!.getAttribute('aria-label')
  /** Laid track and marked cells. */
  const filled = () => document.querySelectorAll('.rails > *, [data-mark]').length

  beforeEach(() => pretendSolved(3))

  it('only takes a ticket for a hint you get, and shows the same one again for free', () => {
    open('/level/4')
    expect(tickets()).toBe('7 tickets')
    click(/^Hint/)
    click('Cancel')
    expect(tickets()).toBe('7 tickets')
    click(/^Hint/)
    click(/^Smart Hint/)
    expect(screen.getByRole('dialog', { name: 'Smart Hint' })).toBeTruthy()
    expect(screen.getByTestId('hint')).toBeTruthy()
    click('Got it')
    expect(screen.queryByTestId('hint')).toBeNull()
    expect(tickets()).toBe('6 tickets')
    click(/^Hint/)
    click(/^Smart Hint.*Free/)
    const before = filled()
    click('Apply')
    expect(filled()).toBeGreaterThan(before)
    expect(tickets()).toBe('6 tickets')
    expect(screen.getByRole('img', { name: 'Score 0' })).toBeTruthy()
    click('Undo')
    expect(filled()).toBe(before)
  })

  it('reveals the cell you tap, but no cell that is filled in', () => {
    open('/level/4')
    const start = boardFromLevel(level)
    const cells = Array.from({ length: level.w * level.h }, (_, i) => ({ r: Math.floor(i / level.w), c: i % level.w }))
    const empty = cells.find((cell) => !createCheck(level).track(cell) && cellView(start, cell.r, cell.c).kind === 'empty')!
    click(/^Hint/)
    click(/^Reveal/)
    touch(level, [level.givens[0]!])
    expect(screen.getByText('Pick an empty cell or a loose end.')).toBeTruthy()
    touch(level, [empty])
    expect(document.querySelectorAll('[data-mark="x"]')).toHaveLength(1)
    expect(tickets()).toBe('6 tickets')
  })

  it('counts for the stars, also after closing the app', () => {
    open('/level/4')
    click(/^Hint/)
    click(/^Smart Hint/)
    click('Apply')
    open('/level/4')
    touch(level, routeCells(level))
    fireEvent.click(button('Tap to skip'))
    expect(screen.getByRole('img', { name: '2 of 3 stars' })).toBeTruthy()
    expect(getSave().levels[level.id]).toMatchObject({ stars: 2 })
  })

  it('stops the clock until the hint is closed', () => {
    vi.useFakeTimers()
    try {
      open('/level/4')
      const time = () => document.querySelector('.game-timer')!.textContent
      const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms))
      click(/^Hint/)
      click(/^Smart Hint/)
      click('Apply')
      wait(3000)
      const before = time()
      expect(before).toBe('0:03')
      // Choosing, reading the hint, and choosing a cell to reveal.
      click(/^Hint/)
      wait(20_000)
      click(/^Smart Hint/)
      wait(20_000)
      click('Got it')
      click(/^Hint/)
      click(/^Reveal/)
      wait(20_000)
      expect(time()).toBe(before)
      click('Cancel')
      wait(2000)
      expect(time()).toBe('0:05')
    } finally {
      vi.useRealTimers()
    }
  })

  it('explains how to get tickets when there are none', () => {
    localStorage.setItem('bracks', JSON.stringify({ ...getSave(), spent: 7 }))
    open('/level/4')
    click(/^Hint/)
    expect(button(/^Smart Hint/).disabled).toBe(true)
    expect(button(/^Reveal/).disabled).toBe(true)
    expect(screen.getByText('No tickets left. You get one for every 3 new stars, also in the daily puzzle and Endless.')).toBeTruthy()
  })

  it('is free in the first three levels, also without tickets', () => {
    localStorage.setItem('bracks', JSON.stringify({ ...getSave(), spent: 7 }))
    open('/level/3')
    for (let n = 0; n < 6; n++) {
      click(/^Hint/)
      click(/^Smart Hint.*Free/)
      click('Apply')
    }
    click(/^Hint/)
    expect(button(/^Reveal.*Free/).disabled).toBe(false)
    expect(getSave().spent).toBe(7)
    expect(getSave().games[LEVELS[2]!.id]!.hints).toBe(6)
  })
})

describe('help for a stuck player', () => {
  const tip = () => document.querySelector('.tip')?.textContent ?? null
  const finger = () => screen.queryByTestId('guide')
  const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms))
  const button = (name: string | RegExp) => screen.getByRole<HTMLButtonElement>('button', { name })

  beforeEach(() => {
    vi.useFakeTimers()
    return () => vi.useRealTimers()
  })

  it('first shows where to look, then the move and why, and costs nothing', () => {
    open('/level/1')
    wait(GUIDE.look - 100)
    expect(tip()).toBeNull()
    wait(100)
    expect(tip()?.trim()).toBe(COACH.lookLine({ kind: 'row', index: 0 }))
    expect(finger()).toBeNull()
    wait(GUIDE.help - GUIDE.look)
    expect(tip()).toBe(`${COACH.full} ${COACH.action.tap}`)
    expect(finger()).toBeTruthy()
    // The player makes the move, and the wait starts again.
    touch(LEVELS[0]!, [{ r: 0, c: 0 }])
    expect(tip()).toBeNull()
    wait(GUIDE.look - 100)
    expect(tip()).toBeNull()
    wait(100)
    expect(tip()).not.toBeNull()
    expect(getSave().games[LEVELS[0]!.id]).toMatchObject({ hints: 0, mistakes: 0 })
    expect(getSave().spent).toBe(0)
  })

  it('waits while the game is paused or a hint is open', () => {
    open('/level/1')
    for (const [show, hide] of [['Pause', 'Resume'], [/^Hint/, 'Cancel']] as const) {
      wait(GUIDE.look)
      expect(tip()).not.toBeNull()
      fireEvent.click(button(show))
      wait(GUIDE.help)
      expect(tip()).toBeNull()
      fireEvent.click(button(hide))
      expect(tip()).toBeNull()
    }
  })

  it('is only there while you learn: not later, not once solved, and not without the tutorial', () => {
    const helps = (path: string) => {
      open(path)
      wait(GUIDE.help)
      return tip() !== null
    }
    expect(helps('/level/2')).toBe(false) // still locked
    pretendSolved(1)
    expect(helps('/level/1')).toBe(false)
    expect(helps('/level/2')).toBe(true)
    skipTutorial()
    expect(helps('/level/2')).toBe(false)
    pretendSolved(3)
    expect(helps('/level/4')).toBe(false)
    // Playing the tutorial again: help after its steps, also in a solved level.
    open('/settings')
    fireEvent.click(button('Play the tutorial again'))
    expect(getSave().skipped).toBe(false)
    wait(GUIDE.help)
    expect(tip()).toBeNull()
    act(() => finishTutorial([LEVELS[0]!.id]))
    wait(GUIDE.help)
    expect(tip()).not.toBeNull()
    touch(LEVELS[0]!, routeCells(LEVELS[0]!))
    // The end of the level, one part after the other.
    for (let i = 0; i < 5; i++) wait(4000)
    fireEvent.click(button('Replay'))
    wait(GUIDE.help)
    expect(tip()).toBeNull()
  })
})

describe('the landscape above the board', () => {
  it('belongs to the part of the Journey, or to the difficulty', () => {
    pretendSolved(100)
    const scene = (path: string) => {
      open(path)
      return document.querySelector<HTMLElement>('.landscape')!.dataset.scene
    }
    expect([1, 26, 51, 76].map((n) => scene(`/level/${n}`))).toEqual(['1', '2', '3', '4'])
    expect([1, 26, 51, 76].map((n) => scene(`/level/9x9/${n}`))).toEqual(['1', '2', '3', '4'])
  })

  it('makes way for a Smart Hint', () => {
    pretendSolved(3)
    open('/level/4')
    const hidden = () => document.querySelector('.landscape')!.classList.contains('hidden')
    expect(hidden()).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: /^Hint/ }))
    fireEvent.click(screen.getByRole('button', { name: /^Smart Hint/ }))
    expect(hidden()).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Got it' }))
    expect(hidden()).toBe(false)
  })
})

describe('out of hearts', () => {
  const keepGoing = () => screen.getByRole<HTMLButtonElement>('button', { name: /^Keep going/ })
  const hearts = () => screen.getByRole('img', { name: /hearts/ }).getAttribute('aria-label')
  /** Opens a level and lays track in three cells without any. */
  const loseAll = (number: number) => {
    open(`/level/${number}`)
    const level = LEVELS[number - 1]!
    const start = boardFromLevel(level)
    const wrong = [...Array(level.w * level.h).keys()]
      .map((i) => ({ r: Math.floor(i / level.w), c: i % level.w }))
      .filter((c) => !createCheck(level).track(c) && cellView(start, c.r, c.c).kind === 'empty')
    for (const cell of wrong.slice(0, 3)) {
      touch(level, [cell])
      touch(level, [cell])
    }
    expect(hearts()).toBe('0 of 3 hearts')
  }

  it('sells new hearts for 10 tickets', () => {
    pretendSolved(30)
    const before = ticketCount(getSave())
    loseAll(31)
    // Only the two buttons, without any explanation.
    expect(screen.getByRole('dialog').textContent).toBe('Out of heartsKeep going 10Retry')
    fireEvent.click(keepGoing())
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(hearts()).toBe('3 of 3 hearts')
    expect(ticketCount(getSave())).toBe(before - 10)
  })

  it('only lets you start over with fewer than 10 tickets', () => {
    pretendSolved(3)
    const before = ticketCount(getSave())
    expect(before).toBeLessThan(10)
    loseAll(4)
    expect(keepGoing().disabled).toBe(true)
    expect(keepGoing().textContent).toBe(`Keep going ${before}/10`)
    expect(screen.getByRole('img', { name: `${before} of 10 tickets` })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(hearts()).toBe('3 of 3 hearts')
    expect(ticketCount(getSave())).toBe(before)
  })
})

describe('your stats', () => {
  // The part about Endless comes last.
  const row = (name: RegExp | string) => screen.getAllByText(name, { selector: 'dt' })[0]!.parentElement!.textContent

  it('adds up all results', () => {
    pretendSolved(30)
    open()
    fireEvent.click(link('Your stats'))
    expect(heading('Your stats')).toBeTruthy()
    expect(row('Levels solved')).toContain('30/1,100')
    const solved = Object.values(getSave().levels)
    expect(row('Stars')).toContain(`${solved.reduce((sum, l) => sum + l.stars, 0)}/3,300`)
    expect(row('With 3 stars')).toContain(`${Math.round((solved.filter((l) => l.stars === 3).length / 30) * 100)}%`)
    expect(row('Hints used')).toContain('0')
    expect(row(/^8×8/)).toMatch(/\d+ levels\d+:\d\d$/)
  })

  it('has something to say before the first level', () => {
    open('/stats')
    expect(row('Levels solved')).toContain('0/1,100')
    expect(row('Play time')).toContain('0 sec')
    expect(screen.getByText(/^Solve a level/)).toBeTruthy()
  })
})

describe('pause menu', () => {
  const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name })
  const FOUR = LEVELS[3]!
  const emptyCell = () =>
    [...Array(FOUR.w * FOUR.h).keys()]
      .map((i) => ({ r: Math.floor(i / FOUR.w), c: i % FOUR.w }))
      .find((c) => !createCheck(FOUR).track(c) && cellView(boardFromLevel(FOUR), c.r, c.c).kind === 'empty')!

  it('has only what belongs to the level, and stops the clock', async () => {
    pretendSolved(3)
    finishTutorial()
    open('/level/4')
    fireEvent.click(button('Pause'))
    expect(button('Restart').disabled).toBe(true)
    expect(screen.queryByText('Reset progress')).toBeNull()
    expect(screen.queryByText('Change level')).toBeNull()
    expect(link('Home').getAttribute('href')).toBe('/')
    fireEvent.click(button('Resume'))
    expect(screen.queryByRole('dialog')).toBeNull()

    touch(FOUR, [emptyCell()])
    await settle()
    fireEvent.click(button('Pause'))
    const saved = () => getSave().games[FOUR.id]!.elapsed
    const at = saved()
    await act(() => new Promise((done) => setTimeout(done, 60)))
    fireEvent.click(button('Resume'))
    expect(saved() - at).toBeLessThan(30)
  })

  it('restarts the level right away', async () => {
    pretendSolved(3)
    finishTutorial()
    open('/level/4')
    touch(FOUR, [emptyCell()])
    await settle()
    const marks = () => document.querySelectorAll('[data-mark="x"]').length
    expect(marks()).toBe(1)
    fireEvent.click(button('Pause'))
    fireEvent.click(button('Restart'))
    expect(marks()).toBe(0)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(getSave().games[FOUR.id]).toBeUndefined()
  })

  it('leads from an endless level to the choice of another one', async () => {
    changeSettings({ generator: { ...DEFAULT_ENDLESS, w: 8, h: 8 } })
    open('/endless/play')
    await waitFor(() => heading('Endless 1'), { timeout: 8000 })
    fireEvent.click(button('Pause'))
    fireEvent.click(link('Change level'))
    expect(button('8×8').getAttribute('aria-pressed')).toBe('true')
  }, 20_000)
})

describe('endless', () => {
  const small = { ...DEFAULT_ENDLESS, w: 8, h: 8 }
  const button = (name: string | RegExp) => screen.getByRole<HTMLButtonElement>('button', { name })
  const now = () => getSave().endless.now!.level
  const started = (name: string) => waitFor(() => heading(name), { timeout: 8000 })
  const pressed = () => screen.getAllByRole('button', { pressed: true }).map((b) => b.textContent)
  const solve = () => {
    touch(now(), routeCells(now()))
    fireEvent.click(button('Tap to skip'))
  }

  it('plays the size and difficulty you choose, and remembers them', async () => {
    open()
    fireEvent.click(link('Endless'))
    expect(pressed()).toEqual(['10×10', 'Easy'])
    fireEvent.click(button('8×8'))
    fireEvent.click(button('Hard'))
    fireEvent.click(link(/^Play.*8×8 · Hard$/))
    expect(screen.getByText('Making a new level')).toBeTruthy()
    await started('Endless 1')
    expect(now()).toMatchObject({ w: 8, h: 8, difficulty: { tier: 3 } })
    expect(screen.getByText('8×8 · Hard')).toBeTruthy()
    expect(document.querySelector('.landscape')!.getAttribute('data-scene')).toBe('3')
    open('/endless')
    expect(pressed()).toEqual(['8×8', 'Hard'])
  }, 20_000)

  it('makes one level after another, with stars, tickets and best times', async () => {
    changeSettings({ generator: small })
    open('/endless/play')
    await started('Endless 1')
    const first = now()
    solve()
    expect(screen.getByRole('dialog', { name: 'Solved' })).toBeTruthy()
    expect(ticketCount(getSave())).toBe(6)
    expect(link('Change level').getAttribute('href')).toBe('/endless')
    fireEvent.click(link('Next level'))
    await started('Endless 2')
    expect(now().id).not.toBe(first.id)
    expect(getSave().levels).toEqual({})
    open('/stats')
    expect(screen.getByRole('row', { name: /^8×8/ }).textContent).toMatch(/^8×80:0\d–––$/)
  }, 20_000)

  it('goes on with an unfinished level, also after choosing another kind', async () => {
    changeSettings({ generator: small })
    open('/endless')
    fireEvent.click(link(/^Play/))
    await started('Endless 1')
    const first = now()
    const free = boardFromLevel(first)
    const cells = Array.from({ length: 64 }, (_, i) => ({ r: Math.floor(i / 8), c: i % 8 }))
    touch(first, [cells.find((cell) => !createCheck(first).track(cell) && cellView(free, cell.r, cell.c).kind === 'empty')!])
    await settle()

    open('/endless')
    fireEvent.click(button('9×9'))
    fireEvent.click(link(/^Continue.*8×8 · Easy · 0:0\d$/))
    expect(heading('Endless 1')).toBeTruthy()
    expect(now().id).toBe(first.id)
    expect(document.querySelectorAll('[data-mark="x"]')).toHaveLength(1)

    fireEvent.click(link('Back'))
    await waitFor(() => heading('Endless'))
    fireEvent.click(link('New level · 9×9 · Easy'))
    await started('Endless 1')
    expect(now().w).toBe(9)
    // Not started yet: it waits, and there is nothing to go on with.
    const second = now()
    open('/endless')
    expect(screen.queryByRole('link', { name: /^Continue/ })).toBeNull()
    fireEvent.click(link(/^Play/))
    expect(now().id).toBe(second.id)
  }, 20_000)

  it('has sliders under Advanced, and can put them back', () => {
    changeSettings({ generator: { ...small, difficulty: 2 } })
    open('/endless')
    expect(screen.queryByRole('img', { name: 'changed' })).toBeNull()
    fireEvent.click(link('Advanced'))
    const longest = () => screen.getByRole<HTMLInputElement>('slider', { name: /^Longest straight/ })
    expect(button('Reset to defaults').disabled).toBe(true)
    fireEvent.change(longest(), { target: { value: '4' } })
    open('/endless')
    expect(screen.getByRole('img', { name: 'changed' })).toBeTruthy()
    open('/endless/advanced')
    expect(longest().value).toBe('4')
    fireEvent.click(button('Reset to defaults'))
    expect(getSave().settings.generator).toEqual({ ...small, difficulty: 2 })
  })
})

describe('settings', () => {
  it('changes the theme right away, and remembers it', () => {
    open('/settings')
    const page = document.documentElement.dataset
    fireEvent.click(screen.getByRole('button', { name: 'Dark' }))
    expect(page.theme).toBe('dark')
    open('/settings')
    expect(screen.getByRole('button', { name: 'Dark' }).getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(screen.getByRole('button', { name: 'Auto' }))
    expect(page.theme).toBeUndefined()
  })

  it.each([true, false])('reduces motion like the phone (%s), until the player uses the switch', (reduce) => {
    phone(reduce)
    open('/settings')
    const less = () => document.documentElement.dataset.motion === 'less'
    const button = () => screen.getByRole('switch', { name: 'Reduced motion' })
    expect(less()).toBe(reduce)
    expect(button().getAttribute('aria-checked')).toBe(String(reduce))
    fireEvent.click(button())
    expect(less()).toBe(!reduce)
    open('/settings')
    expect(less()).toBe(!reduce)
    expect(button().getAttribute('aria-checked')).toBe(String(!reduce))
  })

  it('gives the bar of the phone the colour of the chosen theme', () => {
    document.head.innerHTML = [...html.matchAll(/<meta name="theme-color".*>/g)].join('')
    const media = () => [...document.querySelectorAll('meta')].map((m) => m.getAttribute('media'))
    open('/settings')
    expect(media()).toEqual(['(prefers-color-scheme: light)', '(prefers-color-scheme: dark)'])
    fireEvent.click(screen.getByRole('button', { name: 'Dark' }))
    expect(media()).toEqual(['not all', 'all'])
  })

  it('only resets the progress after asking', () => {
    pretendSolved(5)
    open('/settings')
    const ask = () => fireEvent.click(screen.getByRole('button', { name: 'Reset progress' }))
    ask()
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(Object.keys(getSave().levels)).toHaveLength(5)
    ask()
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }))
    expect(getSave().levels).toEqual({})
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByText('Your progress is reset.')).toBeTruthy()
  })

  it('moves progress to another phone with a backup code', async () => {
    pretendSolved(12)
    const code = await makeBackup(getSave(), new Date('2026-12-24T12:00:00Z'))
    pretendSolved(2)
    open('/settings')
    fireEvent.click(link('Backup'))
    const box = await screen.findByLabelText('Backup code to restore')
    const restore = () => screen.getAllByRole('button', { name: 'Restore' }).at(-1)!

    fireEvent.change(box, { target: { value: code.slice(0, -9) } })
    fireEvent.click(restore())
    await screen.findByText(/end of the code is missing/)

    fireEvent.change(box, { target: { value: code } })
    fireEvent.click(restore())
    const question = await screen.findByRole('dialog')
    expect(question.textContent).toContain('From 24 Dec 2026: 12 levels solved')
    expect(question.textContent).toContain('now: 2 levels solved')
    expect(Object.keys(getSave().levels)).toHaveLength(2)
    fireEvent.click(restore())
    expect(Object.keys(getSave().levels)).toHaveLength(12)
    expect(screen.getByText('Your progress is restored.')).toBeTruthy()
  })

  it('shows the version', () => {
    open('/settings')
    expect(screen.getByText('Version 1.2.3 · PR #1 · a1b2c3d')).toBeTruthy()
    expect(link('Debug')).toBeTruthy()
  })

  it('has no debug pages in the released game, because they can wipe your progress', () => {
    vi.stubGlobal('__BUILD_INFO__', { version: '1.2.3', commit: 'a1b2c3d', pr: null, context: 'production', builtAt: '2026-12-21T14:03:00Z' })
    open('/settings')
    expect(screen.getByText('Version 1.2.3 · main · a1b2c3d')).toBeTruthy()
    expect(screen.queryByText('Debug')).toBeNull()
  })
})

describe('a phone on its side', () => {
  it('covers the game and stops the clock until the phone is upright', async () => {
    const level = LEVELS[0]!
    let sideways = false
    const listeners = new Set<() => void>()
    vi.stubGlobal('matchMedia', (query: string) => ({
      get matches() {
        return sideways && query.includes('landscape')
      },
      addEventListener: (_: string, fn: () => void) => listeners.add(fn),
      removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
    }))
    const turn = (to: boolean) => act(() => {
      sideways = to
      listeners.forEach((fn) => fn())
    })
    vi.useFakeTimers()
    try {
      open('/level/1')
      const time = () => document.querySelector('.game-timer')!.textContent
      const route = routeCells(level)
      const cells = Array.from({ length: level.w * level.h }, (_, i) => ({ r: Math.floor(i / level.w), c: i % level.w }))
      touch(level, [cells.find(({ r, c }) => !route.some((p) => p.r === r && p.c === c))!])
      act(() => void vi.advanceTimersByTime(3000))
      const before = time()
      expect(before).not.toBe('0:00')
      turn(true)
      expect(screen.getByRole('alert').textContent).toContain('Turn your phone upright')
      act(() => void vi.advanceTimersByTime(60_000))
      turn(false)
      expect(screen.queryByRole('alert')).toBeNull()
      expect(time()).toBe(before)
      act(() => void vi.advanceTimersByTime(2000))
      expect(time()).not.toBe(before)
    } finally {
      vi.useRealTimers()
    }
  })
})
