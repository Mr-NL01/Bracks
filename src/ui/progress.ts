import { idAt, numbersOn, PACKS, PAGE_SIZE, pageOf, placeOf, type Pack, type Place } from '../data/levels'
import { LAST_DAY } from '../data/daily'
import { TUTORIAL_LEVELS } from '../data/tutorial'
import { streak, type Day } from '../engine/calendar'
import type { Save } from './save'

/** Which levels are open, and what "Continue" does (SPEC §6.3); and the streak of daily puzzles (SPEC §6.5). */

const isSolved = (save: Save, place: Place) => save.levels[idAt(place)!] !== undefined

/** The first level on a page that is not solved. Null if all of them are. */
export function nextOn(save: Save, pack: Pack, page: number): number | null {
  return numbersOn(page).find((number) => !isSolved(save, { pack, number })) ?? null
}

/** Every page is open from the start; the levels on it open one by one. */
export function isOpen(save: Save, place: Place): boolean {
  if (idAt(place) === undefined) return false
  return isSolved(save, place) || nextOn(save, place.pack, pageOf(place.number)) === place.number
}

/** Solved levels and stars on one page, or in the whole pack. */
export function resultsOn(save: Save, pack: Pack, page?: number): { solved: number; stars: number; total: number } {
  const ids = page === undefined ? pack.ids : pack.ids.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)
  const results = ids.flatMap((id) => save.levels[id] ?? [])
  return { solved: results.length, stars: results.reduce((sum, r) => sum + r.stars, 0), total: ids.length }
}

/**
 * What "Continue" opens: the level that was opened last, until it is solved. After that the next one on its page,
 * then on the pages after it, then in the packs after it. Null if every level is solved.
 */
export function continuePlace(save: Save): Place | null {
  const last = save.last === null ? undefined : placeOf(save.last)
  if (last && isOpen(save, last) && (save.games[save.last!] || !isSolved(save, last))) return last
  const { pack: from, number } = last ?? { pack: PACKS[0]!, number: 1 }
  const at = PACKS.indexOf(from)
  for (const pack of [...PACKS.slice(at), ...PACKS.slice(0, at)]) {
    const first = pack === from ? pageOf(number) : 0
    for (let i = 0; i < pack.pages.length; i++) {
      const next = nextOn(save, pack, (first + i) % pack.pages.length)
      if (next !== null) return { pack, number: next }
    }
  }
  return null
}

/** The page to show when a pack opens: of the last level, or else the first one that is not finished. */
export function pageToShow(save: Save, pack: Pack): number {
  const last = save.last === null ? undefined : placeOf(save.last)
  if (last?.pack === pack) return pageOf(last.number)
  const pages = pack.pages.map((_, page) => resultsOn(save, pack, page))
  const busy = pages.findIndex((p) => p.solved > 0 && p.solved < p.total)
  return busy >= 0 ? busy : Math.max(0, pages.findIndex((p) => p.solved < p.total))
}

/**
 * Done learning: the tutorial is finished or skipped, or enough was solved without it. Until then, Home leads to
 * level 1 instead of to the daily puzzle.
 */
export function knowsTheGame(save: Save): boolean {
  const solved = Object.keys(save.levels).length + Object.keys(save.daily.solved).length + save.endless.played
  return solved >= TUTORIAL_LEVELS.length || TUTORIAL_LEVELS.every((id) => save.taught.includes(id) || save.levels[id])
}

/** Days in a row with the puzzle solved on its own date. After the very last puzzle, the streak stays as it was. */
export function dailyStreak(save: Save, today: Day): { now: number; best: number } {
  const days = Object.entries(save.daily.solved).flatMap(([day, { onDay }]) => (onDay ? [day] : []))
  return streak(days, today > LAST_DAY ? LAST_DAY : today)
}
