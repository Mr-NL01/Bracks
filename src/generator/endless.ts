import { ENDLESS } from '../data/config'
import { SIZE_LIMITS, type Level } from '../engine/level'
import { DEFAULT_KNOBS, generateLevel } from './generate'
import { boringReason } from './quality'

/** What the player can choose for endless levels (SPEC §6.4). Shares are in percent. */
export interface EndlessSettings {
  w: number
  h: number
  /** Least part of the board with track; the most is `ENDLESS.coverageWidth` higher. */
  coverage: number
  straightness: number
  maxStraight: number
  extraGivens: number
  lookAhead: boolean
}

export const DEFAULT_ENDLESS: EndlessSettings = {
  w: 10,
  h: 10,
  coverage: DEFAULT_KNOBS.coverage[0] * 100,
  straightness: DEFAULT_KNOBS.straightness * 100,
  maxStraight: DEFAULT_KNOBS.maxStraight,
  extraGivens: DEFAULT_KNOBS.extraGivens,
  lookAhead: true,
}

/** Settings from the storage: whatever doesn't make sense becomes the default. */
export function readSettings(raw: unknown): EndlessSettings {
  const from = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>
  const number = (key: keyof typeof ENDLESS.ranges) => {
    const { min, max } = ENDLESS.ranges[key]
    const value = from[key]
    return typeof value === 'number' && value >= min && value <= max ? value : DEFAULT_ENDLESS[key]
  }
  const { w, h } = from
  const { minW, maxW, minH, maxH } = SIZE_LIMITS
  const sized = Number.isInteger(w) && Number.isInteger(h) && Number(w) >= minW && Number(w) <= maxW && Number(h) >= minH && Number(h) <= maxH
  return {
    w: sized ? Number(w) : DEFAULT_ENDLESS.w,
    h: sized ? Number(h) : DEFAULT_ENDLESS.h,
    coverage: number('coverage'),
    straightness: number('straightness'),
    maxStraight: number('maxStraight'),
    extraGivens: number('extraGivens'),
    lookAhead: typeof from.lookAhead === 'boolean' ? from.lookAhead : DEFAULT_ENDLESS.lookAhead,
  }
}

/** The same for the same settings: tells whether a level that is ready still fits. */
export const settingsKey = (s: EndlessSettings): string =>
  [s.w, s.h, s.coverage, s.straightness, s.maxStraight, s.extraGivens, s.lookAhead].join(' ')

/** Dull, and not because the player asked for it. */
function isDull(level: Level, s: EndlessSettings): boolean {
  const reason = boringReason(level)
  if (reason === 'too few turns') return s.straightness <= DEFAULT_ENDLESS.straightness
  if (reason === 'too many givens' || reason === 'too little track left to lay') return s.extraGivens === 0
  return reason !== null
}

/**
 * Makes one endless level: one solution, and every step explained by the Smart Hints, because only
 * logic that they know is used. Null if these settings give nothing after a number of tries.
 */
export function makeEndless(s: EndlessSettings, seed: number): Level | null {
  let found: Level | null = null
  for (let i = 0; i < ENDLESS.tries; i++) {
    const made = generateLevel(s.w, s.h, seed + i, {
      coverage: [s.coverage / 100, (s.coverage + ENDLESS.coverageWidth) / 100],
      straightness: s.straightness / 100,
      maxStraight: s.maxStraight,
      extraGivens: s.extraGivens,
      logic: s.lookAhead ? 4 : 3,
      maxRoutes: ENDLESS.routes,
    })
    if (!made) continue
    found = { ...made.level, id: `endless-${s.w}x${s.h}-${seed + i}` }
    if (!isDull(found, s)) break
  }
  return found
}
