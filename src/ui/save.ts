import { useSyncExternalStore } from 'react'
import { TICKETS } from '../data/config'
import { dailyLevel, dailyOn } from '../data/daily'
import { levelAt, LEVELS, PACKS, PAGE_SIZE, placeOf } from '../data/levels'
import { TUTORIAL_LEVELS } from '../data/tutorial'
import { dayOf, type Day } from '../engine/calendar'
import { routeCells } from '../engine/route'
import { parseLevel, type Level } from '../engine/level'
import type { SavedGame } from '../engine/saved'
import { DEFAULT_ENDLESS, readSettings, settingsKey, type EndlessSettings } from '../generator/endless'
import { isInstalled } from './install'

/** Everything the game remembers on this phone (SPEC §11). `index.html` reads the theme from it too. */
const KEY = 'bracks'
/** The save as the version before this one left it. */
const COPY_KEY = 'bracks-before'
const BUILD_KEY = 'bracks-build'

/** The best results of a solved level; each can come from another game. */
export interface LevelResult {
  stars: number
  bestTimeMs: number
  bestScore: number
}

export interface DailyResult extends LevelResult {
  /** Solved on its own date: counts for the streak. */
  onDay: boolean
}

export interface DailySave {
  /** Solved daily puzzles, by date. */
  solved: Record<Day, DailyResult>
  /** Unfinished ones, by level id: so a game never ends up on another level. */
  games: Record<string, SavedGame>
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
  /** How endless levels are made. */
  generator: EndlessSettings
  /** The player has seen how to install the game. */
  tipClosed: boolean
}

/** An endless level; `key` tells with which settings it was made. */
interface EndlessLevel {
  level: Level
  key: string
}

export interface EndlessGame extends EndlessLevel {
  game: SavedGame | null
  /** The best result so far; 0 until it is solved. */
  stars: number
}

export interface Endless {
  /** Levels solved. */
  played: number
  /** All stars together. */
  stars: number
  /** By size and difficulty, such as "10×12 3" (see `endlessKey`). */
  bestTimeMs: Record<string, number>
  /** The level that was opened last. */
  now: EndlessGame | null
  /** Made in advance. */
  next: EndlessLevel | null
}

export interface Save {
  version: 1
  /** Solved levels, by level id. */
  levels: Record<string, LevelResult>
  /** Unfinished games, by level id. */
  games: Record<string, SavedGame>
  /** The level that was opened last. */
  last: string | null
  /** Tickets spent. What was earned follows from the levels. */
  spent: number
  /** Levels whose tutorial is done or skipped. */
  taught: string[]
  /** The player chose to skip the tutorial: no help by itself either. */
  skipped: boolean
  stats: Totals
  endless: Endless
  daily: DailySave
  settings: Settings
}

const NO_TOTALS: Totals = { totalTimeMs: 0, hintsUsed: 0, trackLaid: 0, bestCombo: 0 }
const NO_ENDLESS: Endless = { played: 0, stars: 0, bestTimeMs: {}, now: null, next: null }
const NO_DAILY: DailySave = { solved: {}, games: {} }
const EMPTY: Save = { version: 1, levels: {}, games: {}, last: null, spent: 0, taught: [], skipped: false, stats: NO_TOTALS, endless: NO_ENDLESS, daily: NO_DAILY, settings: { theme: 'auto', motion: 'auto', generator: DEFAULT_ENDLESS, tipClosed: false } }

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const areNumbers = (...list: unknown[]) => list.every((v) => typeof v === 'number' && Number.isFinite(v))

const isResult = (v: unknown): v is LevelResult => isObject(v) && areNumbers(v.stars, v.bestTimeMs, v.bestScore)
const isDailyResult = (v: unknown): v is DailyResult => isResult(v) && typeof (v as Partial<DailyResult>).onDay === 'boolean'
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
  const place = placeOf(id)
  return place ? routeCells(levelAt(place)).length : 0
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

function readEndless(raw: unknown): Endless {
  if (!isObject(raw)) return NO_ENDLESS
  const level = (v: unknown): EndlessLevel | null => {
    try {
      return isObject(v) && typeof v.key === 'string' ? { level: parseLevel(v.level), key: v.key } : null
    } catch {
      return null
    }
  }
  const now = level(raw.now)
  const { game, stars, solved } = isObject(raw.now) ? raw.now : {}
  return {
    played: areNumbers(raw.played) ? (raw.played as number) : 0,
    stars: areNumbers(raw.stars) ? (raw.stars as number) : 0,
    bestTimeMs: keep(raw.bestTimeMs, (v): v is number => areNumbers(v)),
    // Before step 20 there were no stars for these levels, only "solved".
    now: now && { ...now, game: isGame(game) ? game : null, stars: areNumbers(stars) ? (stars as number) : solved === true ? 3 : 0 },
    next: level(raw.next),
  }
}

const parse = (text: string | null): unknown => {
  try {
    return JSON.parse(text ?? 'null')
  } catch {
    return null
  }
}

/**
 * Before a new version touches the save, keeps a copy as the last version left it: if an update ever does
 * something wrong, the next one can repair it. Also asks the phone not to clear the storage of the app.
 */
export function protectSave(build: string): void {
  try {
    const text = localStorage.getItem(KEY)
    if (localStorage.getItem(BUILD_KEY) !== build) {
      if (isObject(parse(text))) localStorage.setItem(COPY_KEY, text!)
      localStorage.setItem(BUILD_KEY, build)
    }
    if (isInstalled()) navigator.storage?.persist?.().catch(() => {})
  } catch {
    // Storage blocked or full: play goes on without the copy.
  }
}

/** Everything that makes sense in a save, also one from an older version. Null if it is no save at all. */
export function readSave(raw: unknown): Save | null {
  if (!isObject(raw)) return null
  const settings = isObject(raw.settings) ? raw.settings : {}
  const levels = keep(raw.levels, isResult)
  const games = keep(raw.games, isGame)
  const spent = areNumbers(raw.spent) ? (raw.spent as number) : 0
  return {
    version: EMPTY.version,
    levels,
    games,
    last: typeof raw.last === 'string' ? raw.last : null,
    spent,
    // Saved before there was a tutorial: not for levels that were already played.
    taught: Array.isArray(raw.taught) ? raw.taught.filter((id) => typeof id === 'string') : TUTORIAL_LEVELS.filter((id) => levels[id] || games[id]),
    skipped: raw.skipped === true,
    stats: isTotals(raw.stats) ? raw.stats : guessTotals(levels, games, spent),
    endless: readEndless(raw.endless),
    // Before step 21 there were no daily puzzles.
    daily: isObject(raw.daily) ? { solved: keep(raw.daily.solved, isDailyResult), games: keep(raw.daily.games, isGame) } : NO_DAILY,
    settings: {
      theme: THEMES.find((t) => t === settings.theme) ?? 'auto',
      motion: MOTIONS.find((m) => m === settings.motion) ?? 'auto',
      generator: readSettings(settings.generator),
      tipClosed: settings.tipClosed === true,
    },
  }
}

/** Made by a version of the game that is newer than this one. */
export const isNewer = (raw: unknown): boolean => isObject(raw) && typeof raw.version === 'number' && raw.version > EMPTY.version

function load(): Save {
  try {
    const text = localStorage.getItem(KEY)
    const read = parse(text)
    // Unreadable is not the same as nothing yet: then the copy counts.
    return readSave(isObject(read) || text === null ? read : parse(localStorage.getItem(COPY_KEY))) ?? EMPTY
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

/** The totals with what was played since this game was last saved, as `old`. */
function countPlay(old: SavedGame | null | undefined, { elapsed, hints = 0, bestCombo }: Pick<SavedGame, 'elapsed' | 'hints' | 'bestCombo'>): Totals {
  const { stats } = getSave()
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
  if (game) update({ games: { ...others, [id]: game }, stats: countPlay(old, game) })
  else if (old) update({ games: others })
}

/** The tutorial of these levels is done. */
export function finishTutorial(ids: string[] = TUTORIAL_LEVELS): void {
  update({ taught: [...new Set([...getSave().taught, ...ids])] })
}

/** No tutorial in any level. */
export function skipTutorial(): void {
  update({ taught: TUTORIAL_LEVELS, skipped: true })
}

/** The first levels show the tutorial again, from their start. Their results stay. */
export function replayTutorial(): void {
  const { games } = getSave()
  update({ taught: [], skipped: false, games: Object.fromEntries(Object.entries(games).filter(([id]) => !TUTORIAL_LEVELS.includes(id))) })
}

export const totalStars = (save: Save): number =>
  Object.entries(save.levels).reduce((sum, [id, { stars }]) => sum + (placeOf(id) ? stars : 0), 0)

export const dailyStars = (save: Save): number => Object.values(save.daily.solved).reduce((sum, { stars }) => sum + stars, 0)

/** Tickets earned so far, with the ones everybody starts with (SPEC §4.6). */
function earnedTickets(save: Save): number {
  const pages = PACKS.flatMap(({ ids, pages }) => pages.filter((_, p) => ids.slice(p * PAGE_SIZE, (p + 1) * PAGE_SIZE).every((id) => save.levels[id])))
  return TICKETS.start + Math.floor((totalStars(save) + save.endless.stars + dailyStars(save)) / TICKETS.starsPerTicket) + pages.length * TICKETS.pageBonus
}

export const ticketCount = (save: Save): number => Math.max(0, earnedTickets(save) - save.spent)

/** Pays for a hint or for new hearts. False if there are not enough tickets. */
export function spendTickets(price: number): boolean {
  const save = getSave()
  if (ticketCount(save) < price) return false
  update({ spent: save.spent + price })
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

const bestOf = (old: LevelResult | undefined, { stars, time, score }: Solved): LevelResult => ({
  stars: Math.max(old?.stars ?? 0, stars),
  bestTimeMs: Math.min(old?.bestTimeMs ?? Infinity, time),
  bestScore: Math.max(old?.bestScore ?? 0, score),
})

/** Compares the save of now with the one before this result. */
const outcome = (before: Save, best: number | undefined, time: number): Outcome => ({
  previous: best ?? null,
  // Only better if you can see it: the screen shows whole seconds.
  isBest: best !== undefined && seconds(time) < seconds(best),
  tickets: earnedTickets(getSave()) - earnedTickets(before),
})

/** The totals with a level that was just solved. */
function countSolved(game: SavedGame | null | undefined, result: Solved, pieces: number): Totals {
  const stats = countPlay(game, { ...result, elapsed: Math.round(result.time) })
  return { ...stats, trackLaid: stats.trackLaid + pieces }
}

/** Keeps the best of every result, and compares the time with the best one so far. */
export function recordResult(id: string, result: Solved): Outcome {
  const before = getSave()
  const old = before.levels[id]
  update({ levels: { ...before.levels, [id]: bestOf(old, result) }, stats: countSolved(before.games[id], result, piecesOf(id)) })
  return outcome(before, old?.bestTimeMs, result.time)
}

/** Keeps the unfinished game of a daily puzzle; null forgets it. */
export function saveDaily(id: string, game: SavedGame | null): void {
  const { daily } = getSave()
  const { [id]: old, ...others } = daily.games
  if (game) update({ daily: { ...daily, games: { ...others, [id]: game } }, stats: countPlay(old, game) })
  else if (old) update({ daily: { ...daily, games: others } })
}

/**
 * Like `recordResult`, for the puzzle of a date. It counts for the streak when it was solved on that date, also when
 * midnight came while playing. Once it does, solving it again later doesn't change that.
 */
export function recordDaily(day: Day, result: Solved, at = Date.now()): Outcome {
  const before = getSave()
  const { daily } = before
  const old = daily.solved[day]
  const level = dailyLevel(dailyOn(day)!)
  const onDay = old?.onDay || [at, at - result.time].some((time) => dayOf(new Date(time)) === day)
  update({
    daily: { ...daily, solved: { ...daily.solved, [day]: { ...bestOf(old, result), onDay } } },
    stats: countSolved(daily.games[level.id], result, routeCells(level).length),
  })
  return outcome(before, old?.bestTimeMs, result.time)
}

/** Best times in Endless are kept for every size and difficulty. */
export const endlessKey = (size: string, tier: number): string => `${size} ${tier}`

/** Keeps a level for when the next one is needed. */
export function keepEndless(level: Level, key: string): void {
  update({ endless: { ...getSave().endless, next: { level, key } } })
}

/** Goes to the level that is ready; without one that fits the settings, there is none for now. */
export function nextEndless(): void {
  const { endless, settings } = getSave()
  const { next } = endless
  const fits = next?.key === settingsKey(settings.generator)
  update({ endless: { ...endless, now: next && fits ? { ...next, game: null, stars: 0 } : null, next: null } })
}

/** Keeps the unfinished game of the endless level with this id. */
export function saveEndless(id: string, game: SavedGame | null): void {
  const { endless } = getSave()
  const { now } = endless
  if (now?.level.id !== id || (!game && !now.game)) return
  update({ endless: { ...endless, now: { ...now, game } }, ...(game && { stats: countPlay(now.game, game) }) })
}

/** Endless levels keep the best time per size and difficulty. Their stars earn tickets, like those of other levels. */
export function recordEndless(result: Solved): Outcome {
  const before = getSave()
  const { endless } = before
  const { now, bestTimeMs, played } = endless
  if (!now) return { previous: null, isBest: false, tickets: 0 }
  const { w, h, difficulty } = now.level
  const key = endlessKey(`${w}×${h}`, difficulty?.tier ?? 1)
  const old = bestTimeMs[key]
  update({
    endless: {
      ...endless,
      played: now.stars > 0 ? played : played + 1,
      stars: endless.stars + Math.max(0, result.stars - now.stars),
      bestTimeMs: { ...bestTimeMs, [key]: Math.min(old ?? Infinity, result.time) },
      now: { ...now, game: null, stars: Math.max(now.stars, result.stars) },
    },
    stats: countSolved(now.game, result, routeCells(now.level).length),
  })
  return outcome(before, old, result.time)
}

export function changeSettings(change: Partial<Settings>): void {
  update({ settings: { ...getSave().settings, ...change } })
}

/** Puts a backup in the place of everything on this phone. */
export function replaceSave(save: Save): void {
  update(save)
}

/** Forgets all levels, results and games; the settings stay. */
export function resetProgress(): void {
  update({ ...EMPTY, settings: getSave().settings })
}

/** Debug: as if the first levels of the Journey are solved, to try out the level grid. */
export function pretendSolved(count: number): void {
  const levels = LEVELS.slice(0, count).map((l, i): [string, LevelResult] => [
    l.id,
    { stars: 3 - (i % 5 === 2 ? 1 : 0) - (i % 7 === 5 ? 1 : 0), bestTimeMs: (45 + ((i * 37) % 90) + i * 4) * 1000, bestScore: 1000 },
  ])
  const solved = Object.fromEntries(levels)
  update({ levels: solved, games: {}, last: null, spent: 0, taught: TUTORIAL_LEVELS, stats: guessTotals(solved, {}, 0) })
}
