import { useId } from 'react'
import type { Board } from '../engine/board'
import type { Level } from '../engine/level'
import { BoardLayer } from './BoardLayer'
import { baseline } from './geometry'
import { useElementSize } from './useElementSize'
import type { Touch } from './touch'
import { usePinch } from './usePinch'
import { useTouch } from './useTouch'
import { CLUE_STRIP, pinned, type Size } from './view'

/** Used until the real size is known (and in tests, where nothing has a size). */
const FALLBACK: Size = { width: 390, height: 520 }

export interface GameBoardProps {
  level: Level
  board: Board
  /** Handles one finger on the board. Without it, the board can only be looked at. */
  touch?: Touch
}

/** The board you play on: fills its container, zooms with two fingers, clues stay in view (SPEC §6.2). */
export function GameBoard({ level, board, touch }: GameBoardProps) {
  const [ref, el, measured] = useElementSize()
  const size = measured ?? FALLBACK
  const { view, zoomed, fit } = usePinch(el, level, size)
  useTouch(el, view, touch)
  const clip = useId()
  const { cell, x, y } = view
  const left = pinned(x)
  const top = pinned(y)
  const right = Math.min(size.width, x + cell * level.w + cell)
  const bottom = Math.min(size.height, y + cell * level.h + cell)
  const font = Math.min(17, Math.max(13, cell * 0.5))

  // A clue whose row or column is mostly off screen is hidden, not squeezed in.
  const clue = (kind: 'row' | 'column', n: number, i: number) => {
    const at = (kind === 'row' ? y : x) + (i + 0.5) * cell
    const from = (kind === 'row' ? top : left) + CLUE_STRIP + font / 3
    const to = (kind === 'row' ? size.height : size.width) - font / 3
    if (at < from || at > to) return null
    return (
      <text
        key={`${kind}${i}`}
        x={kind === 'row' ? left + CLUE_STRIP / 2 : at}
        y={baseline(kind === 'row' ? at : top + CLUE_STRIP / 2, font)}
      >
        {n}
      </text>
    )
  }

  return (
    <div className="game-board" ref={ref} data-cell={cell.toFixed(1)}>
      <svg width={size.width} height={size.height} role="img" aria-label={`${level.w} by ${level.h} board`}>
        <clipPath id={clip}>
          <rect
            x={left + CLUE_STRIP}
            y={top + CLUE_STRIP}
            width={Math.max(0, right - left - CLUE_STRIP)}
            height={Math.max(0, bottom - top - CLUE_STRIP)}
          />
        </clipPath>
        {/* Zoomed in, the grid slides under the clues; otherwise nothing needs hiding. */}
        <g clipPath={zoomed ? `url(#${clip})` : undefined}>
          <g transform={`translate(${x} ${y}) scale(${cell})`}>
            <BoardLayer level={level} board={board} />
          </g>
        </g>
        <g className="game-clues" fontSize={font}>
          {level.cols.map((n, c) => clue('column', n, c))}
          {level.rows.map((n, r) => clue('row', n, r))}
        </g>
      </svg>
      {zoomed && (
        <button type="button" className="fit-button" onClick={fit}>
          Fit
        </button>
      )}
    </div>
  )
}
