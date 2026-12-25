import { placeOf, sizeAt } from '../data/levels'
import { totalStars, type Save } from './save'

export interface Overall {
  solved: number
  stars: number
  /** Part of the solved levels with 3 stars, 0 to 1; null when nothing is solved. */
  perfect: number | null
  /** The best times per board size, averaged; only sizes that were solved, small to big. */
  sizes: { size: string; solved: number; averageMs: number }[]
}

/** What the results of all levels add up to (SPEC §8, Your stats). */
export function overall(save: Save): Overall {
  const done = Object.entries(save.levels).flatMap(([id, result]) => {
    const place = placeOf(id)
    if (!place) return []
    const [w, h] = sizeAt(place)
    return [{ size: `${w}×${h}`, cells: w * h, ...result }]
  })
  const sizes = [...new Set([...done].sort((a, b) => a.cells - b.cells).map((d) => d.size))].map((size) => {
    const times = done.filter((d) => d.size === size).map((d) => d.bestTimeMs)
    return { size, solved: times.length, averageMs: times.reduce((sum, t) => sum + t, 0) / times.length }
  })
  return {
    solved: done.length,
    stars: totalStars(save),
    perfect: done.length > 0 ? done.filter((d) => d.stars === 3).length / done.length : null,
    sizes,
  }
}

/** Play time in words: "45 sec", "12 min", "3 h 05 min". */
export function playTime(ms: number): string {
  const minutes = Math.floor(ms / 60_000)
  if (minutes < 1) return `${Math.floor(ms / 1000)} sec`
  if (minutes < 60) return `${minutes} min`
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')} min`
}
