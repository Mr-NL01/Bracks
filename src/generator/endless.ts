import { ENDLESS } from '../data/config'
import { SQUARE, TALL } from '../data/sizePacks'
import type { Level } from '../engine/level'
import type { Tier } from '../solver/techniques'
import { DEFAULT_KNOBS, generateLevel } from './generate'
import { boringReason } from './quality'

/** What the player can choose for endless levels (SPEC §6.4). Shares are in percent. */
export interface EndlessSettings {
  /** One of the sizes of the level menu. */
  w: number
  h: number
  /** Easy to Expert: the hardest kind of step that a level needs. */
  difficulty: Tier
  /** Least part of the board with track; the most is `ENDLESS.coverageWidth` higher. */
  coverage: number
  straightness: number
  maxStraight: number
  extraGivens: number
}

export const DEFAULT_ENDLESS: EndlessSettings = {
  w: 10,
  h: 10,
  difficulty: 1,
  coverage: DEFAULT_KNOBS.coverage[0] * 100,
  straightness: DEFAULT_KNOBS.straightness * 100,
  maxStraight: DEFAULT_KNOBS.maxStraight,
  extraGivens: DEFAULT_KNOBS.extraGivens,
}

type Slider = keyof typeof ENDLESS.ranges
export const SLIDERS = Object.keys(ENDLESS.ranges) as Slider[]

/** Settings from the storage, also from an older version: whatever doesn't make sense becomes the default. */
export function readSettings(raw: unknown): EndlessSettings {
  const from = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>
  const number = (key: Slider) => {
    const { min, max } = ENDLESS.ranges[key]
    const value = from[key]
    return typeof value === 'number' && value >= min && value <= max ? value : DEFAULT_ENDLESS[key]
  }
  const [w, h] = [...SQUARE, ...TALL].find(([w, h]) => w === from.w && h === from.h) ?? [DEFAULT_ENDLESS.w, DEFAULT_ENDLESS.h]
  return {
    w,
    h,
    difficulty: ([1, 2, 3, 4] as const).find((tier) => tier === from.difficulty) ?? DEFAULT_ENDLESS.difficulty,
    coverage: number('coverage'),
    straightness: number('straightness'),
    maxStraight: number('maxStraight'),
    extraGivens: number('extraGivens'),
  }
}

/** The same for the same settings: tells whether a level that is ready still fits. */
export const settingsKey = (s: EndlessSettings): string =>
  [s.w, s.h, s.difficulty, s.coverage, s.straightness, s.maxStraight, s.extraGivens].join(' ')

/** The player moved one of the sliders. */
export const isAdvanced = (s: EndlessSettings): boolean => SLIDERS.some((key) => s[key] !== DEFAULT_ENDLESS[key])

/** Dull, and not because the player asked for it. */
function isDull(level: Level, s: EndlessSettings): boolean {
  const reason = boringReason(level)
  if (reason === 'too few turns') return s.straightness <= DEFAULT_ENDLESS.straightness
  if (reason === 'too many givens' || reason === 'too little track left to lay') return s.extraGivens === 0
  return reason !== null
}

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now())

/**
 * Makes one endless level: one solution, and every step explained by the Smart Hints, because only
 * logic that they know is used. It tries until the difficulty is right and the level is not dull; if that
 * takes too long, it gives the best one so far. Null if these settings give nothing at all.
 */
export function makeEndless(s: EndlessSettings, seed: number): Level | null {
  let best: { level: Level; flaws: number } | null = null
  const end = now() + ENDLESS.patience
  for (let i = 0; i < ENDLESS.tries && (!best || now() < end); i++) {
    const made = generateLevel(s.w, s.h, seed + i, {
      coverage: [s.coverage / 100, (s.coverage + ENDLESS.coverageWidth) / 100],
      straightness: s.straightness / 100,
      maxStraight: s.maxStraight,
      extraGivens: s.extraGivens,
      logic: s.difficulty,
      maxRoutes: ENDLESS.routes,
    })
    if (!made) continue
    const level = { ...made.level, id: `endless-${s.w}x${s.h}-${seed + i}` }
    // Extra given pieces make a level easier on purpose, sometimes a whole step.
    const tooEasy = level.difficulty?.tier !== s.difficulty && s.extraGivens === 0
    const flaws = (tooEasy ? 2 : 0) + (isDull(level, s) ? 1 : 0)
    if (!best || flaws < best.flaws) best = { level, flaws }
    if (flaws === 0) break
  }
  return best && best.level
}
