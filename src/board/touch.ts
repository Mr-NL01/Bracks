import { markTrack, toggleX, type Cell, type Game } from '../engine/game'
import type { Board } from '../engine/board'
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
  move(p: SlidePoint): void
  up(time: number): void
  /** A second finger came down. */
  pinch(): void
  /** The phone took over the touch, e.g. for a call or a system swipe. */
  cancel(): void
}

export function createTouch(game: Game, tuning: () => Tuning): Touch {
  let slide: Slide | null = null
  let second = false
  let lastTap: { cell: Cell; at: SlidePoint; time: number; before: Board; after: Board } | null = null

  const cellAt = ({ x, y }: SlidePoint): Cell | null => {
    const { w, h } = game.board
    if (x < -REACH || y < -REACH || x > w + REACH || y > h + REACH) return null
    const clamp = (v: number, n: number) => Math.min(n - 1, Math.max(0, Math.floor(v)))
    return { r: clamp(y, h), c: clamp(x, w) }
  }

  const tap = (cell: Cell, at: SlidePoint, time: number) => {
    if (second && lastTap) {
      // The X (or cleared X) of the first tap turns into a `?`; together they are one step for undo.
      const marked = markTrack(lastTap.before, cell)
      if (marked) game.amend(marked)
      lastTap = null
      return
    }
    const before = game.board
    const after = toggleX(before, cell)
    lastTap = after && { cell, at, time, before, after }
    if (after) game.commit(after)
  }

  const finish = () => {
    if (slide?.moved) game.commit(slide.board)
    slide = null
  }

  return {
    down(p, time) {
      const cell = cellAt(p)
      if (!cell) return
      second =
        lastTap !== null &&
        lastTap.after === game.board &&
        time - lastTap.time <= tuning().doubleTapMs &&
        ((cell.r === lastTap.cell.r && cell.c === lastTap.cell.c) ||
          Math.hypot(p.x - lastTap.at.x, p.y - lastTap.at.y) <= SAME_SPOT)
      slide = startSlide(game.board, second && lastTap ? lastTap.cell : cell, p)
    },
    move(p) {
      if (!slide) return
      const before = slide.board
      moveSlide(slide, p, tuning())
      if (slide.board !== before) game.preview(slide.board)
    },
    up(time) {
      if (!slide) return
      if (slide.moved || slide.lost) finish()
      else {
        const { at, finger } = slide
        slide = null
        tap(at, finger, time)
      }
    },
    pinch() {
      if (slide && slide.steps.length <= PINCH_STEPS) {
        if (slide.moved) game.commit(game.board)
        slide = null
      } else finish()
      lastTap = null
    },
    cancel() {
      finish()
      lastTap = null
    },
  }
}
