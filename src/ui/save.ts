import { useSyncExternalStore } from 'react'
import { TICKETS } from '../data/config'
import FIRST_LEVELS from '../data/firstLevels.json'
import { LEVELS, PACKS, PACK_SIZE } from '../data/levels'
import { TUTORIAL_LEVELS } from '../data/tutorial'
import { routeCells } from '../engine/route'
import { parseLevel, type Level } from '../engine/level'
import type { SavedGame } from '../engine/saved'
import { DEFAULT_ENDLESS, readSettings, settingsKey, type EndlessSettings } from '../generator/endless'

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
}

/** An endless level; `key` tells with which settings it was made. */
interface EndlessLevel {
  level: Level
  key: string
}

export interface EndlessGame extends EndlessLevel {
  game: SavedGame | null
  solved: boolean
}

export interface Endless {
  /** Levels solved. */
  played: number
  /** By board size, such as "10×12". */
  bestTimeMs: Record<string, number>
  /** The level that was opened last. */
  now: EndlessGame | null
  /** Made in advance. */
  next: EndlessLevel | null
}

export interface Save {
  /** 1: before the levels got their final order (step 17). */
  version: 2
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
  endless: Endless
  settings: Settings
}

const NO_TOTALS: Totals = { totalTimeMs: 0, hintsUsed: 0, trackLaid: 0, bestCombo: 0 }
const NO_ENDLESS: Endless = { played: 0, bestTimeMs: {}, now: null, next: null }
const EMPTY: Save = { version: 2, levels: {}, games: {}, last: null, spent: 0, taught: [], stats: NO_TOTALS, endless: NO_ENDLESS, settings: { theme: 'auto', motion: 'auto', generator: DEFAULT_ENDLESS } }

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
  const { game, solved } = isObject(raw.now) ? raw.now : {}
  return {
    played: areNumbers(raw.played) ? (raw.played as number) : 0,
    bestTimeMs: keep(raw.bestTimeMs, (v): v is number => areNumbers(v)),
    now: now && { ...now, game: isGame(game) ? game : null, solved: solved === true },
    next: level(raw.next),
  }
}

/**
 * The first players had other levels in most places. Whoever solved level 7 then has solved level 7 now:
 * the sizes are the same. Only for saves with nothing but levels from that time.
 */
function toFinalOrder(levels: Save['levels']): Save['levels'] {
  if (Object.keys(levels).some((id) => !FIRST_LEVELS.includes(id))) return levels
  const moved: Save['levels'] = {}
  LEVELS.slice(0, FIRST_LEVELS.length).forEach(({ id }, i) => {
    const result = levels[id] ?? levels[FIRST_LEVELS[i]!]
    if (result) moved[id] = result
  })
  return moved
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
    if (matchMedia('(display-mode: standalone)').matches) navigator.storage?.persist?.().catch(() => {})
  } catch {
    // Storage blocked or full: play goes on without the copy.
  }
}

function load(): Save {
  try {
    const text = localStorage.getItem(KEY)
    const read = parse(text)
    // Unreadable is not the same as nothing yet: then the copy counts.
    const raw = isObject(read) || text === null ? read : parse(localStorage.getItem(COPY_KEY))
    if (!isObject(raw)) return EMPTY
    const settings = isObject(raw.settings) ? raw.settings : {}
    const results = keep(raw.levels, isResult)
    const levels = raw.version === 1 ? toFinalOrder(results) : results
    const games = keep(raw.games, isGame)
    const spent = areNumbers(raw.spent) ? (raw.spent as number) : 0
    return {
      version: 2,
      levels,
      games,
      last: typeof raw.last === 'string' ? raw.last : null,
      spent,
      // Saved before there was a tutorial: not for levels that were already played.
      taught: Array.isArray(raw.taught) ? raw.taught.filter((id) => typeof id === 'string') : TUTORIAL_LEVELS.filter((id) => levels[id] || games[id]),
      stats: isTotals(raw.stats) ? raw.stats : guessTotals(levels, games, spent),
      endless: readEndless(raw.endless),
      settings: {
        theme: THEMES.find((t) => t === settings.theme) ?? 'auto',
        motion: MOTIONS.find((m) => m === settings.motion) ?? 'auto',
        generator: readSettings(settings.generator),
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
  const stats = countPlay(before.games[id], { ...result, elapsed: Math.round(result.time) })
  update({ levels: { ...levels, [id]: best }, stats: { ...stats, trackLaid: stats.trackLaid + piecesOf(id) } })
  // Only better if you can see it: the screen shows whole seconds.
  return { previous: old?.bestTimeMs ?? null, isBest: !!old && seconds(result.time) < seconds(old.bestTimeMs), tickets: earnedTickets(getSave()) - earnedTickets(before) }
}

const sizeOf = ({ w, h }: Level) => `${w}×${h}`

/** Keeps a level for when the next one is needed. */
export function keepEndless(level: Level, key: string): void {
  update({ endless: { ...getSave().endless, next: { level, key } } })
}

/** Goes to the level that is ready; without one that fits the settings, there is none for now. */
export function nextEndless(): void {
  const { endless, settings } = getSave()
  const { next } = endless
  const fits = next?.key === settingsKey(settings.generator)
  update({ endless: { ...endless, now: next && fits ? { ...next, game: null, solved: false } : null, next: null } })
}

/** Forgets the level that was opened last, finished or not. */
export function dropEndless(): void {
  update({ endless: { ...getSave().endless, now: null } })
}

/** Keeps the unfinished game of the endless level with this id. */
export function saveEndless(id: string, game: SavedGame | null): void {
  const { endless } = getSave()
  const { now } = endless
  if (now?.level.id !== id || (!game && !now.game)) return
  update({ endless: { ...endless, now: { ...now, game } }, ...(game && { stats: countPlay(now.game, game) }) })
}

/** Endless levels keep the best time per size, and earn no stars or tickets. */
export function recordEndless(result: Solved): Outcome {
  const { endless } = getSave()
  const { now, bestTimeMs, played } = endless
  if (!now) return { previous: null, isBest: false, tickets: 0 }
  const size = sizeOf(now.level)
  const old = bestTimeMs[size]
  const stats = countPlay(now.game, { ...result, elapsed: Math.round(result.time) })
  update({
    endless: {
      ...endless,
      played: now.solved ? played : played + 1,
      bestTimeMs: { ...bestTimeMs, [size]: Math.min(old ?? Infinity, result.time) },
      now: { ...now, game: null, solved: true },
    },
    stats: { ...stats, trackLaid: stats.trackLaid + routeCells(now.level).length },
  })
  return { previous: old ?? null, isBest: old !== undefined && seconds(result.time) < seconds(old), tickets: 0 }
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
