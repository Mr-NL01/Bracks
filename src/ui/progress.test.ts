import { beforeEach, describe, expect, it } from 'vitest'
import { idAt, JOURNEY, PACKS, type Pack } from '../data/levels'
import type { SavedGame } from '../engine/saved'
import { continuePlace, isOpen, nextOn, pageToShow, resultsOn } from './progress'
import { getSave, openLevel, recordResult, reloadSave, saveGame, ticketCount } from './save'

const GAME: SavedGame = { board: '0', past: [], hearts: 3, mistakes: 0, keptGoing: false, points: 0, bestCombo: 0, scored: [], elapsed: 5000 }
const ten = PACKS.find((p) => p.key === '10x10')!
const last = PACKS.at(-1)!
const id = (pack: Pack, number: number) => idAt({ pack, number })!
const solve = (pack: Pack, from: number, to = from) => {
  for (let n = from; n <= to; n++) {
    openLevel(id(pack, n))
    recordResult(id(pack, n), { time: 60_000, stars: 3, score: 100, hints: 0, bestCombo: 0 })
  }
}
const open = (pack: Pack, ...numbers: number[]) => numbers.map((number) => isOpen(getSave(), { pack, number }))
const goOn = () => {
  const place = continuePlace(getSave())
  return place && `${place.pack.name} ${place.number}`
}

beforeEach(() => {
  localStorage.clear()
  reloadSave()
})

describe('open levels', () => {
  it('has the first level of every page open, and opens the rest one by one', () => {
    for (const pack of PACKS) expect(open(pack, 1, 2, 26, 27, 51, 76, 100), pack.name).toEqual([true, false, true, false, true, true, false])
    solve(ten, 26)
    expect(open(ten, 2, 26, 27, 28)).toEqual([false, true, true, false])
    expect(open(JOURNEY, 0, 27, 101)).toEqual([false, false, false])
  })

  it('counts what is solved, per page and for the whole pack', () => {
    solve(ten, 26, 28)
    solve(ten, 1)
    expect(resultsOn(getSave(), ten)).toEqual({ solved: 4, stars: 12, total: 100 })
    expect(resultsOn(getSave(), ten, 1)).toEqual({ solved: 3, stars: 9, total: 25 })
    expect(nextOn(getSave(), ten, 1)).toBe(29)
  })
})

describe('continue', () => {
  it('starts with the Journey, and goes on in the pack that was played last', () => {
    expect(goOn()).toBe('Journey 1')
    solve(JOURNEY, 1, 3)
    expect(goOn()).toBe('Journey 4')
    solve(ten, 26)
    expect(goOn()).toBe('10×10 27')
    solve(JOURNEY, 4)
    expect(goOn()).toBe('Journey 5')
  })

  it('goes back to a level that was left halfway, or opened but not played yet', () => {
    solve(JOURNEY, 1, 10)
    openLevel(id(JOURNEY, 3))
    expect(goOn()).toBe('Journey 11')
    saveGame(id(JOURNEY, 3), GAME)
    expect(goOn()).toBe('Journey 3')
    openLevel(id(ten, 51))
    expect(goOn()).toBe('10×10 51')
    // Not a level that doesn't exist (any more), or one that is still closed.
    openLevel('gone')
    expect(goOn()).toBe('Journey 11')
    openLevel(id(ten, 60))
    expect(goOn()).toBe('10×10 51')
  })

  it('after a page goes to the next page, and after a pack to the next pack', () => {
    solve(ten, 26, 50)
    expect(goOn()).toBe('10×10 51')
    solve(ten, 76, 100)
    expect(goOn()).toBe('10×10 1')
    solve(ten, 51, 75)
    solve(ten, 1, 25)
    expect(goOn()).toBe('11×11 1')
    solve(last, 1, 100)
    expect(goOn()).toBe('Journey 1')
  })

  it('has nothing left when all 1,100 levels are solved', () => {
    const levels = Object.fromEntries(PACKS.flatMap((p) => p.ids).map((level) => [level, { stars: 3, bestTimeMs: 1000, bestScore: 1 }]))
    localStorage.setItem('bracks', JSON.stringify({ version: 1, levels, last: id(ten, 5) }))
    reloadSave()
    expect(goOn()).toBeNull()
    // 5 to start with, 1 for every 3 stars and 3 for each of the 44 pages.
    expect(ticketCount(getSave())).toBe(5 + 1100 + 3 * 44)
  })
})

it('opens a pack on the page of the last level, or else on a page that was started', () => {
  expect(pageToShow(getSave(), ten)).toBe(0)
  solve(ten, 51, 52)
  expect(pageToShow(getSave(), ten)).toBe(2)
  solve(JOURNEY, 1)
  expect(pageToShow(getSave(), ten)).toBe(2)
  solve(ten, 1, 25)
  solve(ten, 53, 75)
  solve(JOURNEY, 2)
  expect(pageToShow(getSave(), ten)).toBe(1)
})
