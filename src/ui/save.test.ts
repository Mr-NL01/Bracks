import { beforeEach, describe, expect, it } from 'vitest'
import { LEVELS } from '../data/levels'
import { routeCells } from '../engine/route'
import type { SavedGame } from '../engine/saved'
import {
  changeSettings, continueNumber, getSave, isOpen, nextNumber, openLevel, pretendSolved, recordResult, reloadSave, resetProgress, saveGame,
  spendTicket, ticketCount,
} from './save'

const GAME: SavedGame = {
  board: '0', past: [], hearts: 3, mistakes: 0, keptGoing: false, points: 0, bestCombo: 0, scored: [], elapsed: 5000,
}
const id = (number: number) => LEVELS[number - 1]!.id
const result = (time: number, stars = 3, score = 100) => ({ time, stars, score, hints: 0, bestCombo: 0 })

const NOTHING = { totalTimeMs: 0, hintsUsed: 0, trackLaid: 0, bestCombo: 0 }

beforeEach(() => {
  localStorage.clear()
  reloadSave()
})

describe('results', () => {
  it('keeps the best time, stars and score, also from different games', () => {
    expect(recordResult('a', result(60_000, 1, 500))).toMatchObject({ previous: null, isBest: false })
    expect(recordResult('a', result(70_000, 3, 200))).toMatchObject({ previous: 60_000, isBest: false })
    expect(recordResult('a', result(50_000, 2, 300))).toMatchObject({ previous: 60_000, isBest: true })
    reloadSave()
    expect(getSave().levels.a).toEqual({ stars: 3, bestTimeMs: 50_000, bestScore: 500 })
  })

  it('does not call a time the best when you cannot see the difference', () => {
    recordResult('a', result(60_900))
    expect(recordResult('a', result(60_100)).isBest).toBe(false)
    expect(recordResult('a', result(59_900))).toMatchObject({ previous: 60_100, isBest: true })
  })
})

describe('which level is next', () => {
  it('opens the levels in order', () => {
    expect([1, 2].map((n) => isOpen(getSave(), n))).toEqual([true, false])
    recordResult(id(1), result(1000))
    expect([0, 1, 2, 3].map((n) => isOpen(getSave(), n))).toEqual([false, true, true, false])
    expect(continueNumber(getSave())).toBe(2)
  })

  it('continues the last level that was left halfway', () => {
    pretendSolved(10)
    openLevel(id(3))
    expect(continueNumber(getSave())).toBe(11)
    saveGame(id(3), GAME)
    expect(continueNumber(getSave())).toBe(3)
    saveGame(id(3), null)
    expect(continueNumber(getSave())).toBe(11)
  })

  it('has nothing to continue when all levels are solved', () => {
    pretendSolved(100)
    expect(continueNumber(getSave())).toBeNull()
    expect(nextNumber(getSave())).toBe(101)
    expect(isOpen(getSave(), 100)).toBe(true)
    expect(isOpen(getSave(), 101)).toBe(false)
  })
})

describe('tickets', () => {
  const tickets = () => ticketCount(getSave())

  it('gives 5 to start with, and one for every 3 new stars', () => {
    expect(tickets()).toBe(5)
    expect(recordResult(id(1), result(1000, 2)).tickets).toBe(0)
    expect(recordResult(id(2), result(1000, 2)).tickets).toBe(1)
    expect(tickets()).toBe(6)
    // Solving it again only counts for the stars that are new.
    expect(recordResult(id(2), result(1000, 2)).tickets).toBe(0)
    expect(recordResult(id(1), result(1000, 3)).tickets).toBe(0)
    expect(recordResult(id(2), result(1000, 3)).tickets).toBe(1)
  })

  it('gives extra for finishing a pack', () => {
    pretendSolved(24)
    const before = tickets()
    expect(recordResult(id(25), result(1000, 1)).tickets).toBeGreaterThanOrEqual(3)
    expect(tickets()).toBeGreaterThanOrEqual(before + 3)
  })

  it('can spend no more than there are, also after closing the app', () => {
    for (let i = 0; i < 5; i++) expect(spendTicket()).toBe(true)
    expect(spendTicket()).toBe(false)
    reloadSave()
    expect(tickets()).toBe(0)
    recordResult(id(1), result(1000, 3))
    expect(tickets()).toBe(1)
  })
})

describe('totals', () => {
  const stats = () => getSave().stats
  const pieces = routeCells(LEVELS[0]!).length

  it('counts all time and hints once, also of games that were left or started again', () => {
    saveGame(id(1), { ...GAME, elapsed: 5000, hints: 1, bestCombo: 4 })
    saveGame(id(1), { ...GAME, elapsed: 8000, hints: 2, bestCombo: 4 })
    expect(stats()).toEqual({ totalTimeMs: 8000, hintsUsed: 2, trackLaid: 0, bestCombo: 4 })
    // Started again.
    saveGame(id(1), { ...GAME, elapsed: 0, hints: 0 })
    saveGame(id(1), { ...GAME, elapsed: 2000, hints: 1 })
    reloadSave()
    recordResult(id(1), { ...result(3000), hints: 1, bestCombo: 7 })
    saveGame(id(1), null)
    expect(stats()).toEqual({ totalTimeMs: 11_000, hintsUsed: 3, trackLaid: pieces, bestCombo: 7 })
    // Solved again right away, slower than the best time.
    recordResult(id(1), result(4000))
    expect(stats()).toEqual({ totalTimeMs: 15_000, hintsUsed: 3, trackLaid: 2 * pieces, bestCombo: 7 })
  })

  it('starts with what an older save shows', () => {
    const old = { levels: { [id(1)]: { stars: 3, bestTimeMs: 60_000, bestScore: 1 } }, games: { [id(2)]: { ...GAME, bestCombo: 3 } }, spent: 2 }
    localStorage.setItem('bracks', JSON.stringify(old))
    reloadSave()
    expect(stats()).toEqual({ totalTimeMs: 65_000, hintsUsed: 2, trackLaid: pieces, bestCombo: 3 })
  })
})

describe('storage', () => {
  it('keeps the settings when the progress is reset', () => {
    changeSettings({ theme: 'dark' })
    recordResult('a', result(1000))
    saveGame('b', GAME)
    resetProgress()
    reloadSave()
    expect(getSave()).toEqual({ version: 1, levels: {}, games: {}, last: null, spent: 0, taught: [], stats: NOTHING, settings: { theme: 'dark', motion: 'auto' } })
  })

  it('survives damaged data, and keeps what still makes sense', () => {
    localStorage.setItem('bracks', '{oops')
    reloadSave()
    expect(getSave().levels).toEqual({})
    const good = { stars: 2, bestTimeMs: 1, bestScore: 1 }
    localStorage.setItem('bracks', JSON.stringify({ levels: { a: good, b: 5 }, games: { c: { board: 1 } }, settings: { theme: 'pink' } }))
    reloadSave()
    expect(getSave()).toMatchObject({ levels: { a: good }, games: {}, settings: { theme: 'auto' } })
    expect(getSave().levels.b).toBeUndefined()
  })
})
