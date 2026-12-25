import type { GenerateKnobs } from '../generator/generate'
import type { Tier } from '../solver/techniques'

export type Range = [least: number, most: number]

/**
 * A kind of daily puzzle (SPEC §6.5): a recipe for the generator, and what a level needs to be a good example of it.
 * A new kind only needs a recipe here; `npm run daily` makes the levels.
 */
export interface DailyKind {
  /** Used in daily.json, so it never changes. A kind that becomes something else gets a new key. */
  key: string
  name: string
  about: string
  sizes: [w: number, h: number][]
  /** Landscape 1 to 4 above the board: Meadow, Valley, Harbour or Night. */
  scene: number
  tier: Tier
  /** Difficulty score (SPEC §7.4). */
  score: Range
  knobs?: Partial<GenerateKnobs>
  /** Given pieces. */
  givens: Range
  /** Share of the board with track. */
  track?: Range
  /** Share of the track that turns. */
  turns?: Range
  /** The longest straight has at least this many cells. */
  straight?: number
}

/** One for every day of the week, Monday first. They get harder towards Sunday. */
export const DAILY_WEEK: DailyKind[] = [
  {
    key: 'quick',
    name: 'Quick start',
    about: 'Small, to warm up',
    sizes: [[7, 7], [6, 6]],
    scene: 1,
    tier: 1,
    score: [20, 36],
    givens: [1, 3],
  },
  {
    key: 'winding',
    name: 'Winding road',
    about: 'Curves everywhere',
    sizes: [[8, 8], [9, 9]],
    scene: 2,
    tier: 1,
    score: [36, 60],
    knobs: { straightness: 0.02, maxStraight: 3 },
    givens: [1, 9],
    turns: [0.88, 1],
  },
  {
    key: 'full',
    name: 'Full house',
    about: 'Track on most of the board',
    sizes: [[8, 8]],
    scene: 3,
    tier: 2,
    score: [70, 105],
    knobs: { coverage: [0.8, 0.95] },
    givens: [2, 7],
    track: [0.8, 1],
  },
  {
    key: 'express',
    name: 'Express line',
    about: 'Long, fast straights',
    sizes: [[10, 10], [9, 12]],
    scene: 1,
    tier: 2,
    score: [80, 130],
    knobs: { straightness: 0.87, maxStraight: 11, coverage: [0.43, 0.62] },
    givens: [2, 5],
    turns: [0.12, 0.28],
    straight: 7,
  },
  {
    key: 'blank',
    name: 'Blank map',
    about: 'No track given to start with',
    sizes: [[8, 8], [9, 9], [8, 10]],
    scene: 4,
    tier: 2,
    score: [80, 140],
    knobs: { straightness: 0.75, maxStraight: 7 },
    givens: [0, 0],
  },
  {
    key: 'long',
    name: 'Long haul',
    about: 'A big board, take your time',
    sizes: [[10, 12]],
    scene: 2,
    tier: 2,
    score: [125, 170],
    givens: [2, 9],
  },
  {
    key: 'brain',
    name: 'Brain teaser',
    about: 'Not big, but the hardest of the week',
    sizes: [[9, 9], [10, 10]],
    scene: 3,
    tier: 3,
    score: [150, 215],
    givens: [1, 6],
  },
]

export const kindOf = (key: string): DailyKind | undefined => DAILY_WEEK.find((kind) => kind.key === key)
