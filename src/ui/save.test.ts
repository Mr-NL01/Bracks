import { beforeEach, describe, expect, it } from 'vitest'
import FIRST_LEVELS from '../data/firstLevels.json'
import { LEVELS } from '../data/levels'
import { routeCells } from '../engine/route'
import type { SavedGame } from '../engine/saved'
import { DEFAULT_ENDLESS, settingsKey } from '../generator/endless'
import {
  changeSettings, continueNumber, dropEndless, keepEndless, nextEndless, recordEndless, saveEndless, getSave, isOpen, nextNumber, openLevel, pretendSolved, recordResult, reloadSave, resetProgress, saveGame,
  protectSave, spendTicket, ticketCount,
} from './save'
import released from './saves/v1.0.json'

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

describe('endless', () => {
  const key = settingsKey(DEFAULT_ENDLESS)
  const [a, b] = LEVELS as [(typeof LEVELS)[0], (typeof LEVELS)[0]]
  const endless = () => getSave().endless

  it('only goes to a level that fits the settings', () => {
    keepEndless(a, key)
    changeSettings({ generator: { ...DEFAULT_ENDLESS, w: 8 } })
    nextEndless()
    expect(endless()).toMatchObject({ now: null, next: null })
    changeSettings({ generator: DEFAULT_ENDLESS })
    keepEndless(a, key)
    nextEndless()
    expect(endless().now).toEqual({ level: a, key, game: null, solved: false })
  })

  it('keeps the game and the best time per size, and earns no stars or tickets', () => {
    keepEndless(a, key)
    nextEndless()
    saveEndless(a.id, { ...GAME, elapsed: 5000 })
    // A screen that is closing can't touch another level.
    saveEndless(b.id, { ...GAME, elapsed: 90_000 })
    reloadSave()
    expect(endless().now).toMatchObject({ level: { id: a.id }, game: { elapsed: 5000 }, solved: false })
    expect(recordEndless(result(60_000))).toEqual({ previous: null, isBest: false, tickets: 0 })
    saveEndless(a.id, null)
    expect(recordEndless(result(50_000))).toEqual({ previous: 60_000, isBest: true, tickets: 0 })
    reloadSave()
    expect(endless()).toMatchObject({ played: 1, bestTimeMs: { [`${a.w}×${a.h}`]: 50_000 }, now: { solved: true, game: null } })
    expect(getSave().stats.totalTimeMs).toBe(110_000)
    expect(getSave().levels).toEqual({})
    expect(ticketCount(getSave())).toBe(5)
    dropEndless()
    expect(endless()).toMatchObject({ played: 1, now: null })
  })

  it('survives damaged data', () => {
    localStorage.setItem('bracks', JSON.stringify({ endless: { played: 'x', bestTimeMs: { a: 1, b: 'c' }, now: { key, level: { id: 5 } }, next: 3 }, settings: { generator: { w: 99, h: 8, coverage: 45, maxStraight: 1 } } }))
    reloadSave()
    expect(endless()).toEqual({ played: 0, bestTimeMs: { a: 1 }, now: null, next: null })
    expect(getSave().settings.generator).toEqual({ ...DEFAULT_ENDLESS, coverage: 45 })
  })
})

describe('storage', () => {
  it('keeps the settings when the progress is reset', () => {
    changeSettings({ theme: 'dark' })
    recordResult('a', result(1000))
    saveGame('b', GAME)
    resetProgress()
    reloadSave()
    expect(getSave()).toEqual({ version: 2, levels: {}, games: {}, last: null, spent: 0, taught: [], stats: NOTHING, endless: { played: 0, bestTimeMs: {}, now: null, next: null }, settings: { theme: 'dark', motion: 'auto', generator: DEFAULT_ENDLESS } })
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

describe('progress survives updates (SPEC §11)', () => {
  const store = (save: unknown) => {
    localStorage.setItem('bracks', typeof save === 'string' ? save : JSON.stringify(save))
    reloadSave()
  }

  // A save as version 1.0 writes it. When the save changes: never edit this file, but add one for the new version.
  it('reads everything from a save of version 1.0', () => {
    store(released)
    expect(getSave()).toMatchObject(released)
    expect(nextNumber(getSave())).toBe(4)
    expect(continueNumber(getSave())).toBe(4)
  })

  it('keeps the solved numbers of the first players, whose levels were in another order', () => {
    const solved = FIRST_LEVELS.slice(0, 7).map((old, i) => [old, { stars: 2, bestTimeMs: 1000 * (i + 1), bestScore: 10 }])
    store({ version: 1, levels: Object.fromEntries(solved), games: {}, spent: 1 })
    expect(nextNumber(getSave())).toBeGreaterThanOrEqual(8)
    for (let n = 1; n <= 7; n++) expect(getSave().levels[id(n)]?.stars, `level ${n}`).toBe(2)
    // Saved in the new order now: nothing moves a second time.
    changeSettings({ theme: 'dark' })
    const after = getSave().levels
    reloadSave()
    expect(getSave().levels).toEqual(after)
  })

  it('leaves saves with levels from the final order alone', () => {
    const added = LEVELS.find((l) => !FIRST_LEVELS.includes(l.id))!.id
    const levels = { [added]: { stars: 3, bestTimeMs: 1000, bestScore: 10 }, [id(6)]: { stars: 3, bestTimeMs: 1000, bestScore: 10 } }
    store({ version: 1, levels, games: {}, spent: 0 })
    expect(getSave().levels).toEqual(levels)
  })

  it('keeps a copy from before every new version, and uses it when the save can no longer be read', () => {
    recordResult(id(1), result(1000))
    protectSave('one')
    recordResult(id(2), result(1000))
    protectSave('one')
    store('{ broken')
    expect(Object.keys(getSave().levels)).toEqual([id(1)])
    store({ ...getSave(), levels: { [id(1)]: { stars: 3, bestTimeMs: 1, bestScore: 1 }, [id(2)]: { stars: 3, bestTimeMs: 1, bestScore: 1 } } })
    protectSave('two')
    // A damaged save never replaces a good copy.
    store('{ broken')
    protectSave('three')
    expect(Object.keys(getSave().levels)).toEqual([id(1), id(2)])
  })
})
