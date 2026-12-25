import type { TechniqueId } from '../solver/techniques'

/** Difficulty score (SPEC §7.4): points per use of a technique. */
export const TECHNIQUE_WEIGHTS: Record<TechniqueId, number> = {
  zeroLine: 1,
  lineFull: 1,
  lineNeedsAll: 1,
  forced: 1,
  border: 1,
  deadEnd: 2,
  cornerCell: 3,
  noLoops: 5,
  noEarlyFinish: 5,
  parity: 8,
  lineBudget: 7,
  lookAhead: 15,
}

/** Extra points each time no tier 1 move was available. */
export const NO_EASY_MOVE_BONUS = 3

/** T12: how many easy steps the look-ahead may think through before the clash (SPEC §7.4: 1–2). */
export const LOOK_AHEAD_STEPS = 2

/** Pool quality filter (SPEC §7.2 step 6): share of route cells that turn, and number of different clues. */
export const MIN_TURN_SHARE = 0.35
export const MIN_CLUE_VARIETY = 4
/** Largest share of all cells that may be given, so a level doesn't look half finished at the start. */
export const MAX_GIVEN_SHARE = 0.11
/** Smallest share of all cells where the player still has to lay track, so there is enough to do. */
export const MIN_TRACK_TO_LAY = 0.34

/** The feel of the controls (SPEC §4.2). Try other values in the tuning panel on the game board. */
export const DEFAULT_TUNING = {
  /** Longest time between two taps of a double tap, in milliseconds. */
  doubleTapMs: 250,
  /** How far from the middle of a cell a slide enters the next one, in cells (0.5 = its edge). */
  step: 0.6,
  /** Extra distance to turn a corner, in cells. */
  turn: 0.12,
}

/** Moves in the first moments of a touch wait this long, so a pinch never counts as a wrong move. */
export const PINCH_GRACE_MS = 70

/** Hearts at the start of a level, and after "Keep going" (SPEC §4.3). */
export const HEARTS = 3

/** What tickets are for: hints and new hearts (SPEC §4.6). Every number here also counts for levels that are solved already. */
export const TICKETS = {
  /** What everybody starts with. */
  start: 5,
  /** One ticket for this many stars, counting the best result of every level, also in Endless. */
  starsPerTicket: 3,
  /** For solving all 25 levels of a page: a part of the Journey, or one difficulty of a size. */
  pageBonus: 3,
  /** What one Smart Hint or one Reveal costs. */
  hint: 1,
  /** What "Keep going" costs when the hearts are gone. */
  keepGoing: 10,
}

/** The tutorial, in milliseconds. */
export const GUIDE = {
  /** How long the finger shows a move, longer for each cell. */
  show: 1500,
  perCell: 130,
  /** After a step is done. */
  pause: 600,
  /** No move for this long in levels 1 to 3: shows where to look, and later also the move and why. */
  look: 15_000,
  help: 30_000,
}

/** Endless mode (SPEC §6.4). */
export const ENDLESS = {
  /** What the player can choose. Shares are in percent. */
  ranges: {
    coverage: { min: 30, max: 50, step: 5 },
    straightness: { min: 5, max: 90, step: 5 },
    maxStraight: { min: 3, max: 12, step: 1 },
    extraGivens: { min: 0, max: 8, step: 1 },
  },
  /** The part of the board with track varies this much, in percent. */
  coverageWidth: 15,
  /** Levels to try for one that has the right difficulty and is not dull, and routes to try for each. */
  tries: 24,
  routes: 6,
  /** After this long, the best level so far is good enough, in milliseconds. */
  patience: 8000,
  /** Wait this long before making a level, in milliseconds: maybe the player is still choosing, or a level just started. */
  rest: 500,
}

/** Daily puzzles (SPEC §6.5). */
export const DAILY = {
  /** The date of the first one. */
  first: '2026-12-01',
  /** The most that the route of one may have in common with that of any other level, also mirrored or turned. */
  mostAlike: 0.7,
  /** At a release, the puzzles of this many days ahead are locked too; later ones can still change. */
  lockDays: 90,
  /** `npm run daily -- --again` leaves the puzzles of today and this many days ahead alone. */
  keepDays: 30,
}

/** New versions, in milliseconds: how often to look for one when the app is opened again, and how long switching may take. */
export const UPDATES = { checkEvery: 30 * 60_000, patience: 4000 }

/** Points for each new track cell, times the combo (SPEC §4.5). Every cell counts once per game. */
export const POINTS = 10

/** A correct move within this time after the last one raises the combo. */
export const COMBO_MS = 2500
/** How long the animations in the game take, in milliseconds (SPEC §9.2). `app.css` gets them as `--ms-...`. */
export const MOTION = {
  /** Drawing the track through one cell. */
  draw: 120,
  /** Drawing everything one quick swipe laid at once: longer stretches are drawn faster. */
  longestDraw: 320,
  /** One sleeper dropping into place. */
  sleeper: 180,
  /** A piece that got its second connection. */
  bounce: 180,
  cross: 110,
  clue: 350,
  /** "All track cells found!" coming in above the board. */
  hint: 600,
  /** A light glides over it once every this long. */
  reminder: 4000,
  /** The light that sweeps along the progress bar. */
  barLight: 600,
  /** `+40` floating up, and the score counting up. */
  points: 800,
  count: 500,
  combo: 450,
  progress: 350,
  /** The stats card coming up while the board shrinks. */
  card: 650,
  /** The card of a Smart Hint coming up. */
  hintCard: 350,
  /** To the next level: the old one slides out, then the new one slides in and its cells appear. */
  slide: 260,
  /** In the first levels: from losing the last heart to the three new ones, and how long the text about them stays. */
  refill: 1200,
  refilled: 3000,
  /** What replaces all movement with "Reduce Motion" on. */
  fade: 200,
}

/** The app opens: the logo is drawn, then the rest of the home screen appears, in milliseconds. */
export const INTRO = { logo: 800, rest: 400 }

/** The end of a level, one part after the other, in milliseconds (SPEC §9.3). */
export const FINISH = {
  /** The last piece is drawn, the clues flash. */
  flash: 450,
  /** The light along the track: this long per piece, within limits. */
  runPerPiece: 45,
  shortestRun: 2100,
  longestRun: 3500,
  /** The board already shrinks and the stats card comes up while the light rides this last bit. */
  overlap: 600,
  /** Without the light (reduced motion): the golden track stands out for a moment. */
  rest: 600,
}

/** The numbers on the stats card count up one after the other once it is mostly in view, in milliseconds. */
export const STATS = { wait: 350, count: 400, stagger: 90 }

/** Shown from combo ×2 on; the last one is also the highest combo. */
export const COMBO_WORDS = ['Nice', 'Smooth', 'On Track!', 'Full Steam!', 'Express!', 'Bullet Train!']
