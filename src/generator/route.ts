import type { Port } from '../engine/level'
import { OPPOSITE, type Side } from '../engine/pieces'
import { pick, type Rng } from '../engine/random'

/** Tuning knobs for the route maker (PLAN step 3). */
export interface RouteKnobs {
  /** Share of cells on the route, min and max (SPEC §7.2: 0.35–0.60). */
  coverage: [number, number]
  /** 0 = turn as often as possible, 1 = go straight as often as possible. */
  straightness: number
  /** Longest allowed straight run, in cells. */
  maxStraight: number
  /** Most rows and columns together that may stay empty (clue 0). */
  maxEmptyLines: number
}

export const DEFAULT_ROUTE_KNOBS: RouteKnobs = {
  coverage: [0.4, 0.55],
  straightness: 0.35,
  maxStraight: 7,
  maxEmptyLines: 2,
}

export interface Route {
  entry: Port
  exitSide: Side
  /** One letter per step from the entry cell: N/E/S/W. */
  moves: string
  /** Cells on the route. */
  length: number
  turns: number
}

const SIDES: Side[] = ['N', 'E', 'S', 'W']
const DR: Record<Side, number> = { N: -1, E: 0, S: 1, W: 0 }
const DC: Record<Side, number> = { N: 0, E: 1, S: 0, W: -1 }

/** Sides of a cell that face out of the grid. */
function outwardSides(w: number, h: number, r: number, c: number): Side[] {
  const out: Side[] = []
  if (r === 0) out.push('N')
  if (r === h - 1) out.push('S')
  if (c === 0) out.push('W')
  if (c === w - 1) out.push('E')
  return out
}

function randomBorderPort(rng: Rng, w: number, h: number): Port {
  // Every outward-facing border edge is equally likely.
  const ports: Port[] = []
  for (let c = 0; c < w; c++) {
    ports.push({ r: 0, c, side: 'N' }, { r: h - 1, c, side: 'S' })
  }
  for (let r = 0; r < h; r++) {
    ports.push({ r, c: 0, side: 'W' }, { r, c: w - 1, side: 'E' })
  }
  return pick(rng, ports)
}

/** Distance to the nearest border cell. */
function borderDistance(w: number, h: number, r: number, c: number): number {
  return Math.min(r, c, h - 1 - r, w - 1 - c)
}

/** Rows plus columns that no cell of the route touches. */
function emptyLines(w: number, h: number, cells: { r: number; c: number }[]): number {
  return h - new Set(cells.map((x) => x.r)).size + (w - new Set(cells.map((x) => x.c)).size)
}

/** Weighted random order of the three directions out of a cell. */
function orderMoves(rng: Rng, inSide: Side, straightness: number, preferBorder: ((s: Side) => number) | null): Side[] {
  const options = SIDES.filter((s) => s !== inSide).map((s) => {
    const straight = s === OPPOSITE[inSide]
    let weight = straight ? straightness : (1 - straightness) / 2
    weight = Math.max(weight, 0.02)
    if (preferBorder) weight *= preferBorder(s)
    return { s, key: Math.pow(rng(), 1 / weight) } // weighted sampling without replacement
  })
  return options.sort((a, b) => b.key - a.key).map((o) => o.s)
}

/**
 * Makes a random route from a border entrance to a border exit (SPEC §7.2 step 1):
 * a self-avoiding walk with backtracking that aims for the target coverage.
 * A walk can get stuck, so it tries up to `tries` fresh walks. Null if all fail.
 */
export function makeRoute(rng: Rng, w: number, h: number, knobs: RouteKnobs, tries = 10): Route | null {
  for (let i = 0; i < tries; i++) {
    const route = walkOnce(rng, w, h, knobs, 20000)
    if (route) return route
  }
  return null
}

function walkOnce(rng: Rng, w: number, h: number, knobs: RouteKnobs, budget: number): Route | null {
  const n = w * h
  const minLen = Math.max(2, Math.round(knobs.coverage[0] * n))
  const maxLen = Math.max(minLen, Math.round(knobs.coverage[1] * n))
  const target = minLen + Math.floor(rng() * (maxLen - minLen + 1))
  const minPortDistance = Math.floor((w + h) / 3)

  const entry = randomBorderPort(rng, w, h)
  const visited = new Uint8Array(n)

  interface Frame {
    r: number
    c: number
    inSide: Side
    run: number // straight run length ending here
    options: Side[]
    next: number
    move: Side | null // move that led here
  }

  const frames: Frame[] = []
  const push = (r: number, c: number, inSide: Side, run: number, move: Side | null) => {
    visited[r * w + c] = 1
    const len = frames.length + 1
    const prefer =
      len >= target ? (s: Side) => (borderDistance(w, h, r + DR[s], c + DC[s]) < borderDistance(w, h, r, c) ? 6 : 1) : null
    frames.push({ r, c, inSide, run, options: orderMoves(rng, inSide, knobs.straightness, prefer), next: 0, move })
  }

  push(entry.r, entry.c, entry.side, 1, null)
  let steps = 0

  while (frames.length > 0 && steps++ < budget) {
    const top = frames[frames.length - 1]!
    const len = frames.length

    // Can we leave here?
    if (len >= target && len <= maxLen) {
      const dist = Math.abs(top.r - entry.r) + Math.abs(top.c - entry.c)
      const exits = outwardSides(w, h, top.r, top.c).filter(
        (s) => s !== top.inSide && !(top.r === entry.r && top.c === entry.c),
      )
      if (exits.length > 0 && dist >= minPortDistance && emptyLines(w, h, frames) <= knobs.maxEmptyLines) {
        const exitSide = pick(rng, exits)
        const moves = frames.slice(1).map((f) => f.move!).join('')
        let turns = 0
        for (let i = 1; i < moves.length; i++) if (moves[i] !== moves[i - 1]) turns++
        if (exitSide !== moves[moves.length - 1]) turns++
        if (moves.length > 0 && entry.side !== OPPOSITE[moves[0] as Side]) turns++
        return { entry, exitSide, moves, length: len, turns }
      }
    }

    if (len >= maxLen || top.next >= top.options.length) {
      visited[top.r * w + top.c] = 0
      frames.pop()
      continue
    }

    const s = top.options[top.next++]!
    const nr = top.r + DR[s]
    const nc = top.c + DC[s]
    if (nr < 0 || nr >= h || nc < 0 || nc >= w || visited[nr * w + nc]) continue
    const straight = s === OPPOSITE[top.inSide]
    const run = straight ? top.run + 1 : 2
    if (run > knobs.maxStraight) continue
    push(nr, nc, OPPOSITE[s], run, s)
  }
  return null
}
