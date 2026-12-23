/** Best times, to show "New best!" on a replay. Kept until the tab closes; step 12 saves them for good. */
const KEY = 'bracks-best-times'

function load(): Record<string, number> {
  try {
    return (JSON.parse(sessionStorage.getItem(KEY) ?? '{}') as Record<string, number> | null) ?? {}
  } catch {
    return {}
  }
}

export interface TimeRecord {
  /** The best time before this one, in milliseconds; null the first time. */
  previous: number | null
  isBest: boolean
}

const seconds = (ms: number) => Math.floor(ms / 1000)

/** Compares a time with the best one so far and keeps it if it is better. */
export function recordTime(level: string, ms: number): TimeRecord {
  const best = load()
  const previous = best[level] ?? null
  if (previous === null || ms < previous) {
    try {
      sessionStorage.setItem(KEY, JSON.stringify({ ...best, [level]: ms }))
    } catch {
      // Storage blocked: every time counts as the first.
    }
  }
  // Only better if you can see it: the screen shows whole seconds.
  return { previous, isBest: previous !== null && seconds(ms) < seconds(previous) }
}
