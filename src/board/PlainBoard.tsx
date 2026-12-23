import type { Board } from '../engine/board'
import type { Level } from '../engine/level'
import { BoardLayer } from './BoardLayer'
import { baseline, GUTTER, MARGIN } from './geometry'

const CLUE_SIZE = 0.5

/**
 * A fixed drawing of a board with its clue numbers, for the debug pages (PLAN step 2).
 * It scales to the width of its container. The game itself uses GameBoard.
 */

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
  const line = highlight?.line
  const cut = highlight?.cut
  // One step can change two sides of the same cell: highlight each cell once.
  const lit = new Map(highlight?.cells?.map(({ r, c }) => [`${r},${c}`, { r, c }]))

  const marks = highlight && (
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
  )

  return (
    <svg
      ref={svgRef}
      className="plain-board"
      viewBox={`${-GUTTER} ${-GUTTER} ${w + GUTTER + MARGIN} ${h + GUTTER + MARGIN}`}
      role="img"
      aria-label={`${w} by ${h} board`}
    >
      <BoardLayer look="wood" level={level} board={board} under={marks} />
      <g fill="var(--text)" fontSize={CLUE_SIZE} fontWeight={700} textAnchor="middle" style={{ fontVariantNumeric: 'tabular-nums' }}>
        {level.cols.map((n, c) => (
          <text key={`c${c}`} x={c + 0.5} y={baseline(-0.72, CLUE_SIZE, 0.7)}>
            {n}
          </text>
        ))}
        {level.rows.map((n, r) => (
          <text key={`r${r}`} x={-0.7} y={baseline(r + 0.5, CLUE_SIZE, 0.7)}>
            {n}
          </text>
        ))}
      </g>
    </svg>
  )
}

