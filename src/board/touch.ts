import { PINCH_GRACE_MS } from '../data/config'
import { cellView, type Board } from '../engine/board'
import { markTrack, toggleX, type Cell, type Game } from '../engine/game'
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

/** Extra time before a tap is final, because a second tap may reach us a little late. */
const LATE_MS = 40

/** One finger on the board: decides between tap, double tap and slide (SPEC §4.2). */
export interface Touch {
  down(p: SlidePoint, time: number): void
  move(p: SlidePoint, time: number): void
  up(time: number): void
  /** A second finger came down. */
  pinch(): void
  /** The phone took over the touch, e.g. for a call or a system swipe. */
  cancel(): void
  /** Takes back the last move. A tap that is not checked yet just disappears. */
  undo(): void
}

export function createTouch(game: Game, tuning: () => Tuning): Touch {
  let slide: Slide | null = null
  let downAt = 0
  /** Finger positions from the first moments of a touch, which may still turn out to be a pinch. */
  let early: SlidePoint[] = []
  /** A single tap that is on screen, but only gets checked once it can't become a double tap any more. */
  let tapped: { cell: Cell; at: SlidePoint; time: number; after: Board; timer: ReturnType<typeof setTimeout> } | null =
    null
  /** This touch started as the second tap of a double tap. */
  let second = false

  const cellAt = ({ x, y }: SlidePoint): Cell | null => {
    const { w, h } = game.board
    if (x < -REACH || y < -REACH || x > w + REACH || y > h + REACH) return null
    const clamp = (v: number, n: number) => Math.min(n - 1, Math.max(0, Math.floor(v)))
    return { r: clamp(y, h), c: clamp(x, w) }
  }

  const isRepeat = (cell: Cell, p: SlidePoint, time: number) =>
    tapped !== null &&
    time - tapped.time <= tuning().doubleTapMs &&
    ((cell.r === tapped.cell.r && cell.c === tapped.cell.c) ||
      Math.hypot(p.x - tapped.at.x, p.y - tapped.at.y) <= SAME_SPOT)

  /** True if the tap was right, or if there was none. */
  const settle = (): boolean => {
    if (!tapped) return true
    const { cell, after, timer } = tapped
    clearTimeout(timer)
    tapped = null
    const wrong = !!game.check?.track(cell) && cellView(after, cell.r, cell.c).kind === 'x'
    if (wrong) game.mistake(cell)
    else game.commit(after)
    return !wrong
  }

  const tap = (cell: Cell, at: SlidePoint, time: number) => {
    if (second && tapped) {
      // The first tap is forgotten: together they are one move, a `?`.
      clearTimeout(tapped.timer)
      tapped = null
      const marked = markTrack(game.board, cell)
      if (marked && game.check?.track(cell) === false) game.mistake(cell)
      else game.commit(marked ?? game.board)
      return
    }
    const after = toggleX(game.board, cell)
    if (!after) return
    const timer = setTimeout(() => {
      // While the second tap is still on the screen, its end decides.
      if (!(slide && second)) settle()
    }, tuning().doubleTapMs + LATE_MS)
    tapped = { cell, at, time, after, timer }
    game.tentative(after)
  }

  const finish = () => {
    if (slide?.moved) game.commit(slide.board)
    if (slide?.mistake) game.mistake(slide.mistake)
    slide = null
  }

  const follow = (points: SlidePoint[]) => {
    for (const p of points) {
      if (!slide) return
      const before = slide.board
      const { moved } = slide
      moveSlide(slide, p, tuning())
      // A slide right after a tap: the tap was a single one after all.
      if (!moved && slide.moved && !settle()) {
        slide = null
        return
      }
      if (slide.over) finish()
      else if (slide.board !== before) game.preview(slide.board)
    }
  }

  return {
    down(p, time) {
      const cell = cellAt(p)
      second = cell !== null && isRepeat(cell, p, time)
      if (!second) settle()
      if (!cell || game.view().status !== 'playing') return
      downAt = time
      early = []
      slide =
        second && tapped
          ? startSlide(tapped.after, tapped.cell, p, game.check)
          : startSlide(game.board, cell, p, game.check)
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
      if (slide.moved || slide.lost) {
        settle()
        finish()
      } else {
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
      settle()
    },
    cancel() {
      early = []
      settle()
      finish()
    },
    undo() {
      if (!tapped) {
        game.undo()
        return
      }
      clearTimeout(tapped.timer)
      tapped = null
      game.commit(game.board)
    },
  }
}
