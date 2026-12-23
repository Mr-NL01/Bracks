/** The play time of one game, in milliseconds (SPEC §4.4). */
export interface Clock {
  /** Starts or goes on; no effect while already running. */
  run(now: number): void
  pause(now: number): void
  elapsed(now: number): number
}

/** `before` is the time already played, for a game that was saved. */
export function createClock(before = 0): Clock {
  let since: number | null = null
  const elapsed = (now: number) => before + (since === null ? 0 : now - since)
  return {
    run(now) {
      since ??= now
    },
    pause(now) {
      before = elapsed(now)
      since = null
    },
    elapsed,
  }
}

/** 0:07, 12:34 or 1:02:03. */
export function formatTime(ms: number): string {
  const s = Math.floor(ms / 1000)
  const two = (n: number) => String(n).padStart(2, '0')
  const h = Math.floor(s / 3600)
  const m = Math.floor(s / 60) % 60
  return h > 0 ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`
}
