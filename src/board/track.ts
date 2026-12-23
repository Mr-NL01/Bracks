import type { CellView } from '../engine/board'
import type { Level, Port } from '../engine/level'
import { pieceSides, type Side } from '../engine/pieces'
import { routeCells } from '../engine/route'

/**
 * The shapes of the track, in cell units (one cell = 1). A corner is a quarter circle around the
 * corner of the cell, so rails and sleepers run on smoothly into the next cell.
 */

/** Distance of each rail from the middle of the track. */
const RAIL = 0.13
/** Half the length of a sleeper. */
const SLEEPER = 0.25
/** How far the entrance and exit stick out of the grid. */
const STUB = 0.14

const OUT: Record<Side, [number, number]> = { N: [0, -1], S: [0, 1], W: [-1, 0], E: [1, 0] }

const n = (v: number) => String(Math.round(v * 1000) / 1000)
const line = (x1: number, y1: number, x2: number, y2: number) => `M${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}`

/** A straight stretch from (x, y) in direction (dx, dy). */
function straight(x: number, y: number, [dx, dy]: [number, number], length: number, sleepersAt: number[]): TrackShape {
  const along = (off: number) => line(x - dy * off, y + dx * off, x - dy * off + dx * length, y + dx * off + dy * length)
  return {
    rails: [along(RAIL), along(-RAIL)],
    sleepers: sleepersAt.map((t) =>
      line(x + dx * t - dy * SLEEPER, y + dy * t + dx * SLEEPER, x + dx * t + dy * SLEEPER, y + dy * t - dx * SLEEPER),
    ),
  }
}

/**
 * Everything is in the order of drawing: a piece runs from its first side to its second (`pieceSides`),
 * a loose end from the edge of the cell to the middle.
 */
export interface TrackShape {
  rails: [string, string]
  sleepers: string[]
}

/** The track in a cell, or null if there is none to draw. A loose end stops in the middle of the cell. */
export function trackShape(view: CellView, r: number, c: number): TrackShape | null {
  const x = c + 0.5
  const y = r + 0.5
  if (view.kind === 'stub') {
    const [dx, dy] = OUT[view.side]
    return straight(x + dx / 2, y + dy / 2, [-dx, -dy], 0.5, [0.125, 0.375])
  }
  if (view.kind !== 'piece') return null
  const [a, b] = pieceSides(view.piece).map((s) => OUT[s]) as [[number, number], [number, number]]
  if (a[0] === -b[0] && a[1] === -b[1]) return straight(x + a[0] / 2, y + a[1] / 2, b, 1, [0.125, 0.375, 0.625, 0.875])
  // Turn around the corner between both sides. From there, side a lies towards -b and side b towards -a.
  const kx = x + (a[0] + b[0]) / 2
  const ky = y + (a[1] + b[1]) / 2
  const sweep = b[0] * a[1] - b[1] * a[0] > 0 ? 1 : 0
  const arc = (radius: number) =>
    `M${n(kx - b[0] * radius)} ${n(ky - b[1] * radius)}A${n(radius)} ${n(radius)} 0 0 ${sweep} ${n(kx - a[0] * radius)} ${n(ky - a[1] * radius)}`
  const sleeper = (degrees: number) => {
    const cos = Math.cos((degrees * Math.PI) / 180)
    const sin = Math.sin((degrees * Math.PI) / 180)
    const dx = -b[0] * cos - a[0] * sin
    const dy = -b[1] * cos - a[1] * sin
    return line(kx + dx * (0.5 - SLEEPER), ky + dy * (0.5 - SLEEPER), kx + dx * (0.5 + SLEEPER), ky + dy * (0.5 + SLEEPER))
  }
  return { rails: [arc(0.5 - RAIL), arc(0.5 + RAIL)], sleepers: [15, 45, 75].map(sleeper) }
}

/** The entrance or exit: a bit of track outside the grid. */
export function portShape(p: Port): TrackShape {
  const [dx, dy] = OUT[p.side]
  return straight(p.c + 0.5 + dx / 2, p.r + 0.5 + dy / 2, [dx, dy], STUB, [0.07])
}

/** Length of a quarter circle through a cell; a straight piece is 1. */
const CORNER = Math.PI / 4

/** The whole route as one line, for the light at the end of a level (SPEC §9.3). */
export interface RouteShape {
  /** Through the middle of the track, from just outside the entrance to just outside the exit. */
  middle: string
  length: number
  /** Per cell: its track, and how far along the route its middle is. */
  cells: (TrackShape & { at: number })[]
  /** Points along the line, all about as far apart, from the entrance to the exit. */
  points: [number, number][]
}

/** Points per cell in `RouteShape.points`: enough for a smooth ride through the corners. */
const STEPS = 4

export function routeShape(level: Level): RouteShape {
  const { entry, exit } = level
  const edge = (r: number, c: number, side: Side, out = 0) => {
    const [dx, dy] = OUT[side]
    return `${n(c + 0.5 + dx * (0.5 + out))} ${n(r + 0.5 + dy * (0.5 + out))}`
  }
  let middle = `M${edge(entry.r, entry.c, entry.side, STUB)}L${edge(entry.r, entry.c, entry.side)}`
  let length = STUB
  const points: [number, number][] = []
  const cells = routeCells(level).map(({ r, c, piece, from, to }) => {
    const [ax, ay] = OUT[from]
    const [bx, by] = OUT[to]
    const straight = ax === -bx && ay === -by
    middle += straight ? `L${edge(r, c, to)}` : `A0.5 0.5 0 0 ${bx * ay - by * ax > 0 ? 1 : 0} ${edge(r, c, to)}`
    const size = straight ? 1 : CORNER
    for (let i = 0; i < STEPS; i++) {
      const t = i / STEPS
      const [cos, sin] = [Math.cos((t * Math.PI) / 2), Math.sin((t * Math.PI) / 2)]
      // Around the corner of the cell between both sides, or straight on.
      const x = straight ? ax / 2 - ax * t : (ax * (1 - sin) + bx * (1 - cos)) / 2
      const y = straight ? ay / 2 - ay * t : (ay * (1 - sin) + by * (1 - cos)) / 2
      points.push([c + 0.5 + x, r + 0.5 + y])
    }
    length += size
    return { ...trackShape({ kind: 'piece', piece }, r, c)!, at: length - size / 2 }
  })
  middle += `L${edge(exit.r, exit.c, exit.side, STUB)}`
  const [ox, oy] = OUT[exit.side]
  points.push([exit.c + 0.5 + ox / 2, exit.r + 0.5 + oy / 2])
  return { middle, length: length + STUB, cells, points }
}
