import { useSyncExternalStore } from 'react'
import { TICKETS } from '../data/config'
import { LEVELS, PACKS, PACK_SIZE } from '../data/levels'
import { TUTORIAL_LEVELS } from '../data/tutorial'
import { routeCells } from '../engine/route'
import type { SavedGame } from '../engine/saved'

/** Everything the game remembers on this phone (SPEC §11). `index.html` reads the theme from it too. */
const KEY = 'bracks'

/** The best results of a solved level; each can come from another game. */
export interface LevelResult {
  stars: number
  bestTimeMs: number
  bestScore: number
}

/** A level that was just solved. */
export interface Solved {
  stars: number
  time: number
  score: number
  hints: number
  bestCombo: number
}

/** Added up over all games, also unfinished ones and replays. */
export interface Totals {
  totalTimeMs: number
  hintsUsed: number
  /** Pieces of track in solved levels. */
  trackLaid: number
  bestCombo: number
}

export const THEMES = ['auto', 'light', 'dark'] as const
export const MOTIONS = ['auto', 'full', 'less'] as const

export interface Settings {
  /** Auto follows the phone; for the animations that is until the player uses the switch. */
  theme: (typeof THEMES)[number]
  motion: (typeof MOTIONS)[number]
}

export interface Save {
  version: 1
  /** Solved levels, by level id. */
  levels: Record<string, LevelResult>
  /** Unfinished games, by level id. */
  games: Record<string, SavedGame>
  /** The level that was opened last. */
  last: string | null
  /** Tickets spent on hints. What was earned follows from the levels. */
  spent: number
  /** Levels whose tutorial is done or skipped. */
  taught: string[]
  stats: Totals
  settings: Settings
}

const NO_TOTALS: Totals = { totalTimeMs: 0, hintsUsed: 0, trackLaid: 0, bestCombo: 0 }
const EMPTY: Save = { version: 1, levels: {}, games: {}, last: null, spent: 0, taught: [], stats: NO_TOTALS, settings: { theme: 'auto', motion: 'auto' } }

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const areNumbers = (...list: unknown[]) => list.every((v) => typeof v === 'number' && Number.isFinite(v))

const isResult = (v: unknown): v is LevelResult => isObject(v) && areNumbers(v.stars, v.bestTimeMs, v.bestScore)
const isGame = (v: unknown): v is SavedGame =>
  isObject(v) &&
  typeof v.board === 'string' &&
  Array.isArray(v.past) &&
  v.past.every(Array.isArray) &&
  Array.isArray(v.scored) &&
  areNumbers(v.hearts, v.mistakes, v.points, v.bestCombo, v.elapsed)

/** The entries of a saved list that make sense; one damaged entry doesn't cost the rest. */
function keep<T>(list: unknown, fits: (v: unknown) => v is T): Record<string, T> {
  if (!isObject(list)) return {}
  return Object.fromEntries(Object.entries(list).filter((entry): entry is [string, T] => fits(entry[1])))
}

const piecesOf = (id: string): number => {
  const level = LEVELS.find((l) => l.id === id)
  return level ? routeCells(level).length : 0
}

/** A save from before the totals were kept: at least what the results and unfinished games show. */
function guessTotals(levels: Save['levels'], games: Save['games'], spent: number): Totals {
  const sum = (list: number[]) => list.reduce((a, b) => a + b, 0)
  const open = Object.values(games)
  return {
    totalTimeMs: sum([...Object.values(levels).map((l) => l.bestTimeMs), ...open.map((g) => g.elapsed)]),
    hintsUsed: Math.max(spent, sum(open.map((g) => g.hints ?? 0))),
    trackLaid: sum(Object.keys(levels).map(piecesOf)),
    bestCombo: Math.max(0, ...open.map((g) => g.bestCombo)),
  }
}

const isTotals = (v: unknown): v is Totals => isObject(v) && areNumbers(v.totalTimeMs, v.hintsUsed, v.trackLaid, v.bestCombo)

function load(): Save {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (!isObject(raw)) return EMPTY
    const settings = isObject(raw.settings) ? raw.settings : {}
    const levels = keep(raw.levels, isResult)
    const games = keep(raw.games, isGame)
    const spent = areNumbers(raw.spent) ? (raw.spent as number) : 0
    return {
      version: 1,
      levels,
      games,
      last: typeof raw.last === 'string' ? raw.last : null,
      spent,
      // Saved before there was a tutorial: not for levels that were already played.
      taught: Array.isArray(raw.taught) ? raw.taught.filter((id) => typeof id === 'string') : TUTORIAL_LEVELS.filter((id) => levels[id] || games[id]),
      stats: isTotals(raw.stats) ? raw.stats : guessTotals(levels, games, spent),
      settings: {
        theme: THEMES.find((t) => t === settings.theme) ?? 'auto',
        motion: MOTIONS.find((m) => m === settings.motion) ?? 'auto',
      },
    }
  } catch {
    return EMPTY
  }
}

let current: Save | null = null
const listeners = new Set<() => void>()

export function getSave(): Save {
  current ??= load()
  return current
}

function update(change: Partial<Save>): void {
  current = { ...getSave(), ...change }
  try {
    localStorage.setItem(KEY, JSON.stringify(current))
  } catch {
    // Storage blocked or full: it still counts until the page closes.
  }
  listeners.forEach((fn) => fn())
}

export function subscribeSave(fn: () => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function useSave(): Save {
  return useSyncExternalStore(subscribeSave, getSave)
}

/** Reads the storage again, as when the app opens. For tests. */
export function reloadSave(): void {
  current = null
  listeners.forEach((fn) => fn())
}

export function openLevel(id: string): void {
  if (getSave().last !== id) update({ last: id })
}

/** The totals with what was played since this game was last saved. */
function countPlay(id: string, { elapsed, hints = 0, bestCombo }: Pick<SavedGame, 'elapsed' | 'hints' | 'bestCombo'>): Totals {
  const { stats, games } = getSave()
  const old = games[id]
  // Less time on the clock than before: the level was started again.
  const [time, helped] = old && old.elapsed <= elapsed ? [old.elapsed, old.hints ?? 0] : [0, 0]
  return {
    ...stats,
    totalTimeMs: stats.totalTimeMs + elapsed - time,
    hintsUsed: stats.hintsUsed + Math.max(0, hints - helped),
    bestCombo: Math.max(stats.bestCombo, bestCombo),
  }
}

/** Keeps an unfinished game; null forgets it. */
export function saveGame(id: string, game: SavedGame | null): void {
  const { [id]: old, ...others } = getSave().games
  if (game) update({ games: { ...others, [id]: game }, stats: countPlay(id, game) })
  else if (old) update({ games: others })
}

/** The tutorial of these levels is done or skipped. */
export function finishTutorial(ids: string[] = TUTORIAL_LEVELS): void {
  update({ taught: [...new Set([...getSave().taught, ...ids])] })
}

/** The first levels show the tutorial again, from their start. Their results stay. */
export function replayTutorial(): void {
  const { games } = getSave()
  update({ taught: [], games: Object.fromEntries(Object.entries(games).filter(([id]) => !TUTORIAL_LEVELS.includes(id))) })
}

export const totalStars = (save: Save): number => LEVELS.reduce((sum, l) => sum + (save.levels[l.id]?.stars ?? 0), 0)

/** Tickets earned so far, with the ones everybody starts with (SPEC §4.6). */
function earnedTickets(save: Save): number {
  const packs = PACKS.filter((_, p) => LEVELS.slice(p * PACK_SIZE, (p + 1) * PACK_SIZE).every((l) => save.levels[l.id]))
  return TICKETS.start + Math.floor(totalStars(save) / TICKETS.starsPerTicket) + packs.length * TICKETS.packBonus
}

export const ticketCount = (save: Save): number => Math.max(0, earnedTickets(save) - save.spent)

/** Pays for a hint. False if there are not enough tickets. */
export function spendTicket(): boolean {
  const save = getSave()
  if (ticketCount(save) < TICKETS.hint) return false
  update({ spent: save.spent + TICKETS.hint })
  return true
}

/** How a result compares with what was there before. */
export interface Outcome {
  /** The best time before this one, in milliseconds; null the first time. */
  previous: number | null
  isBest: boolean
  /** Tickets earned with it. */
  tickets: number
}

const seconds = (ms: number) => Math.floor(ms / 1000)

/** Keeps the best of every result, and compares the time with the best one so far. */
export function recordResult(id: string, result: Solved): Outcome {
  const before = getSave()
  const { levels } = before
  const old = levels[id]
  const best: LevelResult = {
    stars: Math.max(old?.stars ?? 0, result.stars),
    bestTimeMs: Math.min(old?.bestTimeMs ?? Infinity, result.time),
    bestScore: Math.max(old?.bestScore ?? 0, result.score),
  }
  const stats = countPlay(id, { ...result, elapsed: Math.round(result.time) })
  update({ levels: { ...levels, [id]: best }, stats: { ...stats, trackLaid: stats.trackLaid + piecesOf(id) } })
  // Only better if you can see it: the screen shows whole seconds.
  return { previous: old?.bestTimeMs ?? null, isBest: !!old && seconds(result.time) < seconds(old.bestTimeMs), tickets: earnedTickets(getSave()) - earnedTickets(before) }
}

export function changeSettings(change: Partial<Settings>): void {
  update({ settings: { ...getSave().settings, ...change } })
}

/** Forgets all levels, results and games; the settings stay. */
export function resetProgress(): void {
  update({ ...EMPTY, settings: getSave().settings })
}

/** Debug: as if the first levels are solved, to try out the level grid. */
export function pretendSolved(count: number): void {
  const levels = LEVELS.slice(0, count).map((l, i): [string, LevelResult] => [
    l.id,
    { stars: 3 - (i % 5 === 2 ? 1 : 0) - (i % 7 === 5 ? 1 : 0), bestTimeMs: (45 + ((i * 37) % 90) + i * 4) * 1000, bestScore: 1000 },
  ])
  const solved = Object.fromEntries(levels)
  update({ levels: solved, games: {}, last: null, spent: 0, taught: TUTORIAL_LEVELS, stats: guessTotals(solved, {}, 0) })
}

/** The first level that is not solved; levels up to this number are open. One past the end if all are solved. */
export function nextNumber(save: Save): number {
  const at = LEVELS.findIndex((l) => !save.levels[l.id])
  return at < 0 ? LEVELS.length + 1 : at + 1
}

export const isOpen = (save: Save, number: number): boolean =>
  number >= 1 && number <= LEVELS.length && (number <= nextNumber(save) || !!save.levels[LEVELS[number - 1]!.id])

/** What "Continue" opens: the unfinished game of the last visit, or the next level. Null if all are solved. */
export function continueNumber(save: Save): number | null {
  const last = LEVELS.findIndex((l) => l.id === save.last) + 1
  if (last > 0 && save.last && save.games[save.last] && isOpen(save, last)) return last
  const next = nextNumber(save)
  return next <= LEVELS.length ? next : null
}
