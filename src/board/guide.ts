import type { TutorialStep } from '../data/tutorial'
import { cellView, trackSides, type Board } from '../engine/board'
import { hasTrack, type Cell, type Game } from '../engine/game'
import { DELTA } from '../engine/pieces'
import type { SlidePoint } from '../engine/slide'
import type { Touch } from './touch'

/** The finger may come down this far from the first cell, in cells. */
const NEAR = 1

export const pathCells = (step: TutorialStep): Cell[] => (step.path ?? []).map(([r, c]) => ({ r, c }))
const middle = ({ r, c }: Cell): SlidePoint => ({ x: c + 0.5, y: r + 0.5 })
const distance = (a: SlidePoint, b: SlidePoint) => Math.hypot(a.x - b.x, a.y - b.y)

/** Whether the board shows what this step asks for. Never for a step without a move. */
export function stepDone(b: Board, step: TutorialStep): boolean {
  const cells = pathCells(step)
  switch (step.move) {
    case undefined:
      return false
    case 'tap':
    case 'cross':
      return cells.every(({ r, c }) => cellView(b, r, c).kind === 'x')
    case 'double':
      return cells.every((cell) => hasTrack(b, cell))
    case 'lay':
      return cells.slice(1).every((to, i) => {
        const from = cells[i]!
        return trackSides(b, from.r, from.c).some((s) => from.r + DELTA[s].dr === to.r && from.c + DELTA[s].dc === to.c)
      })
  }
}

/** Where to go on when the level was left halfway the tutorial: after the last move that is done. */
export function resumeAt(b: Board, steps: TutorialStep[]): number {
  return steps.reduce((at, step, i) => (stepDone(b, step) ? i + 1 : at), 0)
}

/**
 * Lets the player make exactly the move of this step: other cells do nothing, and a slide sticks to its
 * path, however wobbly the finger is. A slide that stops halfway is taken back, to try again.
 */
export function createGuide(touch: Touch, game: Game, step: TutorialStep, onDone: () => void): Touch {
  let points = pathCells(step).map(middle)
  /** How far along the path the finger is, in cells; null when it isn't on it. */
  let at: number | null = null
  let before = game.board

  /** The place on the path closest to the finger. */
  const along = (p: SlidePoint): number => {
    let best = { at: 0, far: Infinity }
    points.slice(1).forEach((b, i) => {
      const a = points[i]!
      const t = Math.min(1, Math.max(0, (p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)))
      const far = distance(p, { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
      if (far < best.far) best = { at: i + t, far }
    })
    return best.at
  }
  const pointAt = (t: number): SlidePoint => {
    const a = points[Math.floor(t)]!
    const b = points[Math.ceil(t)]!
    const part = t - Math.floor(t)
    return { x: a.x + (b.x - a.x) * part, y: a.y + (b.y - a.y) * part }
  }
  const end = () => {
    at = null
    if (stepDone(game.board, step)) onDone()
    else if (points.length > 1 && game.board !== before) game.undo()
  }

  return {
    down(p, time) {
      const ends = [points[0]!, points.at(-1)!]
      // X marks may also be laid from the other end.
      if (step.move === 'cross' && distance(p, ends[1]!) < distance(p, ends[0]!)) points = [...points].reverse()
      if (distance(p, points[0]!) > NEAR) return
      at = 0
      before = game.board
      touch.down(points[0]!, time)
    },
    move(p, time) {
      if (at === null || points.length < 2) return
      const to = along(p)
      // Every corner in between, so a fast finger doesn't cut it.
      if (to > at) for (let i = Math.floor(at) + 1; i < to; i++) touch.move(points[i]!, time)
      else for (let i = Math.ceil(at) - 1; i > to; i--) touch.move(points[i]!, time)
      at = to
      touch.move(pointAt(to), time)
    },
    up(time) {
      if (at === null) return
      // A tap is no slide: it would only put an X in the first cell.
      if (points.length > 1 && at < 0.5) touch.cancel()
      else touch.up(time)
      end()
    },
    pinch() {
      if (at === null) return
      touch.pinch()
      end()
    },
    cancel() {
      if (at === null) return
      touch.cancel()
      end()
    },
  }
}
