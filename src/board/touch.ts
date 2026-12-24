import { PINCH_GRACE_MS } from '../data/config'
import type { Board } from '../engine/board'
import { crossOut, loosen, markTrack, toggleX, type Cell, type Game } from '../engine/game'
import { moveSlide, startSlide, type Slide, type SlidePoint, type SlideTuning } from '../engine/slide'

/** Everything about the feel of the controls that can be tuned (defaults in data/config.ts). */
export interface Tuning extends SlideTuning {
  /** Longest time between two taps that still counts as a double tap, in milliseconds. */
  doubleTapMs: number
}

/** A touch this far outside the grid still counts for the cell next to it, in cells. */
const REACH = 0.4
/** The second tap of a double tap may land this far from the first, even in a neighbouring cell. */
const SAME_SPOT = 0.4
/** A second finger this early means the player wanted to zoom: the slide is taken back. */
const PINCH_STEPS = 2

/** One finger on the board: decides between tap, double tap and slide (SPEC §4.2). */
export interface Touch {
  down(p: SlidePoint, time: number): void
  move(p: SlidePoint, time: number): void
  up(time: number): void
  /** A second finger came down. */
  pinch(): void
  /** The phone took over the touch, e.g. for a call or a system swipe. */
  cancel(): void
}

/** The cell under a finger, also from just outside the grid. */
function cellAt({ x, y }: SlidePoint, { w, h }: { w: number; h: number }): Cell | null {
  if (x < -REACH || y < -REACH || x > w + REACH || y > h + REACH) return null
  const clamp = (v: number, n: number) => Math.min(n - 1, Math.max(0, Math.floor(v)))
  return { r: clamp(y, h), c: clamp(x, w) }
}

/** Only picks one cell, for Reveal (SPEC §5): a tap counts, sliding and zooming don't. */
export function createPicker(grid: { w: number; h: number }, onPick: (cell: Cell) => void): Touch {
  let start: SlidePoint | null = null
  const stop = () => {
    start = null
  }
  return {
    down(p) {
      start = p
    },
    move(p) {
      if (start && Math.hypot(p.x - start.x, p.y - start.y) > SAME_SPOT) start = null
    },
    up() {
      const cell = start && cellAt(start, grid)
      start = null
      if (cell) onPick(cell)
    },
    pinch: stop,
    cancel: stop,
  }
}

export function createTouch(game: Game, tuning: () => Tuning): Touch {
  let slide: Slide | null = null
  let downAt = 0
  /** Finger positions from the first moments of a touch, which may still turn out to be a pinch. */
  let early: SlidePoint[] = []
  let lastTap: { cell: Cell; at: SlidePoint; time: number; before: Board; after: Board } | null = null
  /** This touch started as the second tap of a double tap. */
  let second = false

  const tap = (cell: Cell, at: SlidePoint, time: number) => {
    if (second && lastTap) {
      // The X (or cleared X) of the first tap turns into a `?`; together they are one step for undo.
      const { before, after } = lastTap
      lastTap = null
      const marked = markTrack(before, cell)
      if (!marked) {
        // Already track: its connections are taken away, so it can be laid differently.
        const loose = loosen(after, cell, game.fixed)
        if (loose) game.commit(loose, cell)
        return
      }
      const wrong = game.check?.track(cell) === false
      game.amend(wrong ? crossOut(before, [cell]) : marked, cell)
      if (wrong) game.mistake({ cell, side: null })
      return
    }
    const before = game.board
    const after = toggleX(before, cell) ?? before
    lastTap = { cell, at, time, before, after }
    if (after !== before) game.commit(after, cell)
  }

  const finish = () => {
    if (slide?.moved) game.commit(slide.board, slide.at)
    if (slide?.mistake) game.mistake(slide.mistake)
    slide = null
  }

  const follow = (points: SlidePoint[]) => {
    for (const p of points) {
      if (!slide) return
      const before = slide.board
      moveSlide(slide, p, tuning())
      if (slide.over) finish()
      else if (slide.board !== before) game.preview(slide.board, slide.at)
    }
  }

  return {
    down(p, time) {
      const cell = cellAt(p, game.board)
      if (!cell || game.view().status !== 'playing') return
      second =
        lastTap !== null &&
        lastTap.after === game.board &&
        time - lastTap.time <= tuning().doubleTapMs &&
        ((cell.r === lastTap.cell.r && cell.c === lastTap.cell.c) ||
          Math.hypot(p.x - lastTap.at.x, p.y - lastTap.at.y) <= SAME_SPOT)
      downAt = time
      early = []
      slide = startSlide(game.board, second && lastTap ? lastTap.cell : cell, p, game.fixed, game.check)
    },
    move(p, time) {
      if (!slide) return
      if (time - downAt < PINCH_GRACE_MS) {
        early.push(p)
        return
      }
      follow([...early.splice(0), p])
    },
    up(time) {
      follow(early.splice(0))
      if (!slide) return
      if (slide.moved || slide.lost) finish()
      else {
        const { at, finger } = slide
        slide = null
        tap(at, finger, time)
      }
    },
    pinch() {
      early = []
      if (slide && slide.steps.length <= PINCH_STEPS) {
        if (slide.moved) game.commit(game.board)
        slide = null
      } else finish()
      lastTap = null
    },
    cancel() {
      early = []
      finish()
      lastTap = null
    },
  }
}
