import { beforeEach, describe, expect, it } from 'vitest'
import { dailyLevel, dailyOn, LAST_DAY } from '../data/daily'
import { LEVELS } from '../data/levels'
import { TUTORIAL_LEVELS } from '../data/tutorial'
import { addDays } from '../engine/calendar'
import { routeCells } from '../engine/route'
import type { SavedGame } from '../engine/saved'
import { DEFAULT_ENDLESS, settingsKey } from '../generator/endless'
import {
  changeSettings, endlessKey, finishTutorial, skipTutorial, keepEndless, nextEndless, recordEndless, saveEndless, getSave, pretendSolved, recordResult, reloadSave, resetProgress, saveGame,
  protectSave, recordDaily, saveDaily, spendTickets, ticketCount,
} from './save'
import { continuePlace, dailyStreak, knowsTheGame } from './progress'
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

  it('gives extra for finishing 25 levels', () => {
    pretendSolved(24)
    const before = tickets()
    expect(recordResult(id(25), result(1000, 1)).tickets).toBeGreaterThanOrEqual(3)
    expect(tickets()).toBeGreaterThanOrEqual(before + 3)
  })

  it('can spend no more than there are, also after closing the app', () => {
    for (let i = 0; i < 5; i++) expect(spendTickets(1)).toBe(true)
    expect(spendTickets(1)).toBe(false)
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
    expect(endless().now).toEqual({ level: a, key, game: null, stars: 0 })
  })

  it('keeps the game, and the best time per size and difficulty', () => {
    keepEndless(a, key)
    nextEndless()
    saveEndless(a.id, { ...GAME, elapsed: 5000 })
    // A screen that is closing can't touch another level.
    saveEndless(b.id, { ...GAME, elapsed: 90_000 })
    reloadSave()
    expect(endless().now).toMatchObject({ level: { id: a.id }, game: { elapsed: 5000 }, stars: 0 })
    expect(recordEndless(result(60_000))).toMatchObject({ previous: null, isBest: false })
    saveEndless(a.id, null)
    expect(recordEndless(result(50_000))).toMatchObject({ previous: 60_000, isBest: true })
    reloadSave()
    expect(endless()).toMatchObject({ played: 1, bestTimeMs: { [endlessKey(`${a.w}×${a.h}`, 1)]: 50_000 }, now: { game: null } })
    expect(getSave().stats.totalTimeMs).toBe(110_000)
    expect(getSave().levels).toEqual({})
    // The same size, but harder: that is another list.
    keepEndless({ ...a, difficulty: { ...a.difficulty!, tier: 3 } }, key)
    nextEndless()
    expect(recordEndless(result(70_000)).previous).toBeNull()
  })

  it('earns tickets with its stars, together with those of other levels', () => {
    const solve = (stars: number, fresh = true) => {
      if (fresh) {
        keepEndless(a, key)
        nextEndless()
      }
      return recordEndless({ ...result(1000), stars }).tickets
    }
    expect(solve(3)).toBe(1)
    expect(solve(2)).toBe(0)
    // Again: only what is better than before counts.
    expect(solve(1, false)).toBe(0)
    expect(solve(3, false)).toBe(1)
    expect(solve(3, false)).toBe(0)
    expect(endless()).toMatchObject({ played: 2, stars: 6, now: { stars: 3 } })
    expect(solve(1)).toBe(0)
    expect(recordResult(id(1), { ...result(1000), stars: 2 }).tickets).toBe(1)
    reloadSave()
    expect(ticketCount(getSave())).toBe(8)
  })

  it('survives damaged data', () => {
    localStorage.setItem('bracks', JSON.stringify({ endless: { played: 'x', bestTimeMs: { a: 1, b: 'c' }, now: { key, level: { id: 5 } }, next: 3 }, settings: { generator: { w: 99, h: 8, coverage: 45, maxStraight: 1 } } }))
    reloadSave()
    expect(endless()).toEqual({ played: 0, stars: 0, bestTimeMs: { a: 1 }, now: null, next: null })
    expect(getSave().settings.generator).toEqual({ ...DEFAULT_ENDLESS, coverage: 45 })
  })
})

describe('daily puzzles', () => {
  /** A moment on this phone. */
  const at = (day: string, time = '12:00') => new Date(`${day}T${time}:00`).getTime()
  const solved = () => getSave().daily.solved
  const days = (today: string) => dailyStreak(getSave(), today)

  it('count for the streak only when they are solved on their own date', () => {
    for (const day of ['2026-12-07', '2026-12-08', '2026-12-09']) recordDaily(day, result(60_000), at(day))
    expect(days('2026-12-09')).toEqual({ now: 3, best: 3 })
    // Missed the 10th, and solved it later: stars, but no streak.
    recordDaily('2026-12-11', result(60_000), at('2026-12-11'))
    recordDaily('2026-12-10', result(60_000), at('2026-12-11', '20:00'))
    expect(solved()['2026-12-10']).toMatchObject({ stars: 3, onDay: false })
    expect(days('2026-12-11')).toEqual({ now: 1, best: 3 })
    // Playing one again doesn't change anything about that.
    recordDaily('2026-12-08', result(50_000), at('2026-12-20'))
    recordDaily('2026-12-10', result(50_000), at('2026-12-20'))
    reloadSave()
    expect(solved()['2026-12-08']).toMatchObject({ bestTimeMs: 50_000, onDay: true })
    expect(days('2026-12-20')).toEqual({ now: 0, best: 3 })
  })

  it('still count when midnight comes while you play', () => {
    recordDaily('2026-12-07', result(10 * 60_000), at('2026-12-08', '00:06'))
    recordDaily('2026-12-14', result(5 * 60_000), at('2026-12-15', '00:06'))
    expect(solved()).toMatchObject({ '2026-12-07': { onDay: true }, '2026-12-14': { onDay: false } })
  })

  it('earn tickets with their stars, and keep unfinished games', () => {
    const before = ticketCount(getSave())
    const { id } = dailyLevel(dailyOn('2026-12-07')!)
    saveDaily(id, { ...GAME, elapsed: 5000 })
    reloadSave()
    expect(getSave().daily.games[id]).toMatchObject({ elapsed: 5000 })
    expect(recordDaily('2026-12-07', result(8000), at('2026-12-07'))).toMatchObject({ previous: null, isBest: false, tickets: 1 })
    saveDaily(id, null)
    expect(ticketCount(getSave())).toBe(before + 1)
    expect(getSave().daily.games).toEqual({})
    expect(getSave().stats.totalTimeMs).toBe(8000)
    // Again: only stars that are new count.
    expect(recordDaily('2026-12-07', result(7000), at('2026-12-07'))).toMatchObject({ previous: 8000, isBest: true, tickets: 0 })
  })

  it('leave the streak as it was after the very last puzzle', () => {
    for (const day of [addDays(LAST_DAY, -1), LAST_DAY]) recordDaily(day, result(1000), at(day))
    expect(days(addDays(LAST_DAY, 40)).now).toBe(2)
  })

  it('survive damaged data', () => {
    const good = { stars: 2, bestTimeMs: 1, bestScore: 1, onDay: true }
    localStorage.setItem('bracks', JSON.stringify({ daily: { solved: { '2026-12-07': good, '2026-12-08': { stars: 1 } }, games: { a: 3 } } }))
    reloadSave()
    expect(getSave().daily).toEqual({ solved: { '2026-12-07': good }, games: {} })
    localStorage.setItem('bracks', JSON.stringify({ daily: 5 }))
    reloadSave()
    expect(getSave().daily).toEqual({ solved: {}, games: {} })
  })
})

it('knows when a player is done learning', () => {
  const knows = () => knowsTheGame(getSave())
  expect(knows()).toBe(false)
  recordResult(TUTORIAL_LEVELS[0]!, result(1000))
  finishTutorial([TUTORIAL_LEVELS[1]!])
  expect(knows()).toBe(false)
  finishTutorial([TUTORIAL_LEVELS[2]!])
  expect(knows()).toBe(true)
  resetProgress()
  skipTutorial()
  expect(knows()).toBe(true)
  resetProgress()
  // Enough other levels, without the tutorial.
  for (const number of [4, 5, 6]) recordResult(id(number), result(1000))
  expect(knows()).toBe(true)
})

describe('storage', () => {
  it('keeps the settings when the progress is reset', () => {
    changeSettings({ theme: 'dark' })
    recordResult('a', result(1000))
    saveGame('b', GAME)
    resetProgress()
    reloadSave()
    expect(getSave()).toEqual({ version: 1, levels: {}, games: {}, last: null, spent: 0, taught: [], skipped: false, stats: NOTHING, endless: { played: 0, stars: 0, bestTimeMs: {}, now: null, next: null }, daily: { solved: {}, games: {} }, settings: { theme: 'dark', motion: 'auto', generator: DEFAULT_ENDLESS, tipClosed: false } })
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
    expect(continuePlace(getSave())).toMatchObject({ pack: { key: 'journey' }, number: 4 })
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
