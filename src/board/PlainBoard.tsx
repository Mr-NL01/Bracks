import type { Board, CellView } from '../engine/board'
import { cellView } from '../engine/board'
import { pieceSides } from '../engine/pieces'
import type { Side } from '../engine/pieces'
import type { Level, Port } from '../engine/level'
import { GUTTER, MARGIN } from './geometry'

/**
 * A plain SVG drawing of a board: squares, lines and clue numbers (PLAN step 2).
 * Units are cells; the SVG scales to the width of its container.
 * The real game board (step 6) replaces this.
 */

const STUB = 0.22
const TRACK_WIDTH = 0.2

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

/** Cells to point out, e.g. a solver step or a hint. */
export interface Highlight {
  /** A whole row or column. */
  line?: { kind: 'row' | 'column'; index: number }
  /** The grid line just before this row or column. */
  cut?: { kind: 'row' | 'column'; index: number }
  /** The cell the reasoning is about. */
  focus?: { r: number; c: number }
  /** The cells that change. */
  cells?: { r: number; c: number }[]
}

export interface PlainBoardProps {
  level: Level
  board: Board
  highlight?: Highlight
  /** Ref to the SVG element, e.g. to measure its rendered size. */
  svgRef?: (el: SVGSVGElement | null) => void
}

export function PlainBoard({ level, board, highlight, svgRef }: PlainBoardProps) {
  const { w, h } = level
  const given = new Set(level.givens.map((g) => `${g.r},${g.c}`))
  const line = highlight?.line
  const cut = highlight?.cut
  // One step can change two sides of the same cell: highlight each cell once.
  const lit = new Map(highlight?.cells?.map(({ r, c }) => [`${r},${c}`, { r, c }]))
  const cells = []
  const tracks = []
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const key = `${r},${c}`
      cells.push(
        <rect
          key={key}
          x={c}
          y={r}
          width={1}
          height={1}
          fill={given.has(key) ? 'var(--given)' : 'var(--cell)'}
          stroke="var(--grid-line)"
          strokeWidth={1}
          vectorEffect="non-scaling-stroke"
        />,
      )
      const view = cellView(board, r, c)
      const d = trackPath(view, r, c)
      if (d) tracks.push(<path key={key} d={d} />)
      if (view.kind === 'unknownTrack') {
        tracks.push(
          <text key={key} x={c + 0.5} y={r + 0.5} fill="var(--rail)" stroke="none" fontSize={0.6} fontWeight={700} textAnchor="middle" dominantBaseline="central">
            ?
          </text>,
        )
      }
      if (view.kind === 'x') {
        tracks.push(<path key={key} d={`M ${c + 0.3} ${r + 0.3} L ${c + 0.7} ${r + 0.7} M ${c + 0.7} ${r + 0.3} L ${c + 0.3} ${r + 0.7}`} />)
      }
    }
  }

  return (
    <svg
      ref={svgRef}
      className="plain-board"
      viewBox={`${-GUTTER} ${-GUTTER} ${w + GUTTER + MARGIN} ${h + GUTTER + MARGIN}`}
      role="img"
      aria-label={`${w} by ${h} board`}
    >
      <g>{cells}</g>
      {highlight && (
        <g fill="var(--accent)" data-testid="highlight">
          {line && (
            <rect
              x={line.kind === 'row' ? 0 : line.index}
              y={line.kind === 'row' ? line.index : 0}
              width={line.kind === 'row' ? w : 1}
              height={line.kind === 'row' ? 1 : h}
              opacity={0.25}
            />
          )}
          {[...lit].map(([key, { r, c }]) => (
            <rect key={key} className="lit-cell" x={c} y={r} width={1} height={1} opacity={0.5} />
          ))}
          {cut && (
            <path
              d={cut.kind === 'row' ? `M 0 ${cut.index} H ${w}` : `M ${cut.index} 0 V ${h}`}
              stroke="var(--accent)"
              strokeWidth={0.12}
            />
          )}
          {highlight.focus && (
            <rect
              x={highlight.focus.c + 0.05}
              y={highlight.focus.r + 0.05}
              width={0.9}
              height={0.9}
              rx={0.1}
              fill="none"
              stroke="var(--accent)"
              strokeWidth={0.1}
            />
          )}
        </g>
      )}
      <g fill="none" stroke="var(--rail)" strokeWidth={TRACK_WIDTH} strokeLinecap="round">
        {tracks}
        <path d={portStub(level.entry)} />
        <path d={portStub(level.exit)} />
      </g>
      <g fill="var(--text)" fontSize={0.5} fontWeight={700} textAnchor="middle" dominantBaseline="central" style={{ fontVariantNumeric: 'tabular-nums' }}>
        {level.cols.map((n, c) => (
          <text key={`c${c}`} x={c + 0.5} y={-0.72}>
            {n}
          </text>
        ))}
        {level.rows.map((n, r) => (
          <text key={`r${r}`} x={-0.7} y={r + 0.5}>
            {n}
          </text>
        ))}
      </g>
    </svg>
  )
}

