import { memo, type ReactNode } from 'react'
import type { Board, CellView } from '../engine/board'
import { cellView } from '../engine/board'
import type { Level, Port } from '../engine/level'
import { OPPOSITE, pieceSides, type Side } from '../engine/pieces'
import { baseline } from './geometry'

/**
 * Cells, track, X and `?` marks, in cell units (one cell = 1). Plain looks for now;
 * step 10 gives the track its rails and sleepers.
 */

const STUB = 0.16
const TRACK_WIDTH = 0.2
const X_WIDTH = 0.09

const SIDE_POINT: Record<Side, [number, number]> = {
  N: [0.5, 0],
  S: [0.5, 1],
  W: [0, 0.5],
  E: [1, 0.5],
}

const OUTWARD: Record<Side, [number, number]> = { N: [0, -1], S: [0, 1], W: [-1, 0], E: [1, 0] }

function trackPath(view: CellView, r: number, c: number): string | null {
  const at = (s: Side) => `${c + SIDE_POINT[s][0]} ${r + SIDE_POINT[s][1]}`
  const center = `${c + 0.5} ${r + 0.5}`
  if (view.kind === 'piece') {
    const [a, b] = pieceSides(view.piece)
    return `M ${at(a)} Q ${center} ${at(b)}`
  }
  if (view.kind === 'stub') return `M ${at(view.side)} L ${center}`
  return null
}

function portStub(p: Port): string {
  const [px, py] = SIDE_POINT[p.side]
  const [dx, dy] = OUTWARD[p.side]
  const x = p.c + px
  const y = p.r + py
  return `M ${x} ${y} L ${x + dx * STUB} ${y + dy * STUB}`
}

/** A `?`: large on its own in a tile, small next to a stub, on the side that is still open. */
function questionMark(view: CellView, r: number, c: number) {
  if (view.kind === 'unknownTrack') return { x: c + 0.5, y: r + 0.5, size: 0.62 }
  if (view.kind !== 'stub') return null
  const [dx, dy] = OUTWARD[OPPOSITE[view.side]]
  return { x: c + 0.5 + dx * 0.3, y: r + 0.5 + dy * 0.31, size: 0.44 }
}

interface BoardLayerProps {
  level: Level
  board: Board
  /** Drawn on the cells but under the track, e.g. a highlight. */
  under?: ReactNode
}

function BoardLayerView({ level, board, under }: BoardLayerProps) {
  const given = new Set(level.givens.map((g) => `${g.r},${g.c}`))
  const cells = []
  const tracks = []
  const crosses = []
  const questions = []
  for (let r = 0; r < level.h; r++) {
    for (let c = 0; c < level.w; c++) {
      const key = `${r},${c}`
      const view = cellView(board, r, c)
      const fill = given.has(key) ? 'var(--given)' : view.kind === 'unknownTrack' ? 'var(--unknown)' : 'var(--cell)'
      cells.push(<rect key={key} data-mark={view.kind === 'unknownTrack' ? 'unknown' : undefined} x={c} y={r} width={1} height={1} fill={fill} />)
      const d = trackPath(view, r, c)
      if (d) tracks.push(<path key={key} d={d} />)
      if (view.kind === 'x') {
        crosses.push(<path key={key} data-mark="x" d={`M ${c + 0.32} ${r + 0.32} l 0.36 0.36 m 0 -0.36 l -0.36 0.36`} />)
      }
      const q = questionMark(view, r, c)
      if (q) {
        questions.push(
          <text key={key} x={q.x} y={baseline(q.y, q.size)} fontSize={q.size}>
            ?
          </text>,
        )
      }
    }
  }
  return (
    <>
      <g stroke="var(--grid-line)" strokeWidth={0.03}>
        {cells}
      </g>
      {under}
      <g fill="none" stroke="var(--mark)" strokeWidth={X_WIDTH} strokeLinecap="round">
        {crosses}
      </g>
      <g fill="none" stroke="var(--rail)" strokeWidth={TRACK_WIDTH} strokeLinecap="round">
        {tracks}
        <path d={portStub(level.entry)} />
        <path d={portStub(level.exit)} />
      </g>
      <g fill="var(--rail)" fontWeight={700} textAnchor="middle">
        {questions}
      </g>
    </>
  )
}

/** Only redrawn when the level or board changes, so zooming stays smooth on 12×16. */
export const BoardLayer = memo(BoardLayerView)
