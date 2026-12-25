import { useEffect, useId, useState } from 'react'
import { cellView, type Board } from '../engine/board'
import { clueStates, type ClueState } from '../engine/check'
import type { Cell, Gain, Mistake } from '../engine/game'
import type { Level } from '../engine/level'
import type { Hint } from '../solver/hint'
import { BoardLayer } from './BoardLayer'
import type { TutorialStep } from '../data/tutorial'
import { GuideLayer } from './GuideLayer'
import { HintLayer } from './HintLayer'
import { LightRun } from './LightRun'
import { MistakeMark } from './MistakeMark'
import { useNews, useRecent } from './news'
import { baseline, DIGIT_HEIGHT } from './geometry'
import { useElementSize } from './useElementSize'
import type { Touch } from './touch'
import { usePinch } from './usePinch'
import { useTouch } from './useTouch'
import { CLUE_GUTTER, CLUE_STRIP, EDGE, pinned, type Size, type View } from './view'

/** Used until the real size is known (and in tests, where nothing has a size). */
const FALLBACK: Size = { width: 390, height: 520 }

/** Points float up this far (see `float-up` in app.css), so they need this much room below the top. */
const GAIN_ROOM = 62

export interface GameBoardProps {
  level: Level
  board: Board
  /** Handles one finger on the board. Without it, the board can only be looked at. */
  touch?: Touch
  /** The last mistake: a new object shows it. */
  missed?: Mistake | null
  /** Where the player's last move is; without it, changes are not animated. */
  at?: Cell | null
  /** Points of the last move: a new object shows them. */
  gain?: Gain | null
  /** The level is solved: shows the whole board and takes no more touches. */
  finished?: boolean
  /** Time the light takes along the finished track; 0 shows it golden at once, null not yet. */
  light?: number | null
  /** A Smart Hint to point out; the whole board comes in view. */
  hint?: Hint | null
  /** A step of the tutorial to show. */
  guide?: TutorialStep | null
  /** Help for a player who is stuck: like a step of the tutorial, but the whole board can still be used. */
  help?: TutorialStep | null
  /** Height that is left above a card at the bottom: the board shrinks to fit in it. */
  room?: number | null
  /** Tells how much height is free above the board, for messages. */
  onAbove?: (height: number) => void
}

/** Moves the board up and makes it smaller, to stay in view above the card. */
function shrink(level: Level, { cell, y }: View, size: Size, room: number) {
  const top = y - CLUE_GUTTER
  const height = cell * level.h + CLUE_GUTTER + EDGE
  const scale = Math.min(1, room / height)
  return {
    transform: `translateY(${(room - height * scale) / 2 - top}px) scale(${scale})`,
    transformOrigin: `${size.width / 2}px ${top}px`,
  }
}

/** Keeps counting mistakes, so the same cell can flash twice in a row. */
function useFlash(missed: Mistake | null | undefined) {
  const [flash, setFlash] = useState({ missed, id: 0 })
  if (flash.missed !== missed) setFlash({ missed, id: flash.id + 1 })
  return flash
}

/** The board you play on: fills its container, zooms with two fingers, clues stay in view (SPEC §6.2). */
export function GameBoard({ level, board, touch, missed, at = null, gain = null, finished = false, light = null, hint = null, guide = null, help = null, room = null, onAbove }: GameBoardProps) {
  const [ref, el, measured] = useElementSize()
  const size = measured ?? FALLBACK
  const { view, zoomed, fit } = usePinch(el, level, size)
  useTouch(el, view, touch)
  useEffect(() => {
    if (finished || hint) fit()
  }, [finished, hint, fit])
  const clip = useId()
  const flash = useFlash(missed)
  const news = useNews(level, board, at)
  const gains = useRecent(gain)
  const clues = clueStates(level, board)
  const { cell, x, y } = view
  const left = pinned(x)
  const top = pinned(y)
  useEffect(() => onAbove?.(Math.round(top)), [onAbove, top])
  const right = Math.min(size.width, x + cell * level.w + cell)
  const bottom = Math.min(size.height, y + cell * level.h + cell)
  const line = (hint ?? guide ?? help)?.line
  const digit = 0.7 * Math.min(17, Math.max(13, cell * 0.5))
  const font = digit / DIGIT_HEIGHT

  // A clue whose row or column is mostly off screen is hidden, not squeezed in.
  const clue = (kind: 'row' | 'column', n: number, i: number, state: ClueState) => {
    const mid = (kind === 'row' ? y : x) + (i + 0.5) * cell
    const from = (kind === 'row' ? top : left) + CLUE_STRIP + font / 3
    const to = (kind === 'row' ? size.height : size.width) - font / 3
    if (mid < from || mid > to) return null
    const cx = kind === 'row' ? left + CLUE_STRIP / 2 : mid
    const cy = kind === 'row' ? mid : top + CLUE_STRIP / 2
    const under = cy + digit / 2 + 3
    return (
      <g
        key={`${kind}${i}`}
        className={`clue ${state}${news.clues.has(`${kind}${i}`) ? ' pop' : ''}${line?.kind === kind && line.index === i ? ' lit' : ''}`}
        style={{ transformOrigin: `${cx}px ${cy}px` }}
      >
        {state === 'done' && <circle className="clue-ring" cx={cx} cy={cy} r={digit} style={{ transformOrigin: `${cx}px ${cy}px` }} />}
        <text x={cx} y={baseline(cy, font)}>
          {n}
        </text>
        {/* Done is only green, without a ✓ (step 10 playtest); too many also gets a line. */}
        {state === 'over' && <path d={`M ${cx - 5} ${under + 1} h 10`} />}
      </g>
    )
  }

  return (
    // Two names for the same shake: switching between them starts it again.
    <div className={`game-board${flash.missed ? ` shake-${flash.id % 2}` : ''}`} ref={ref} data-cell={cell.toFixed(1)}>
      <svg
        width={size.width}
        height={size.height}
        style={room === null ? undefined : shrink(level, view, size, room)}
        role="img" aria-label={`${level.w} by ${level.h} board`}
      >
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
            <BoardLayer level={level} board={board} fresh={news.cells} />
            {hint && <HintLayer level={level} hint={hint} />}
            {guide && <GuideLayer level={level} step={guide} />}
            {help && <GuideLayer key={help.text} level={level} step={help} soft />}
            {light !== null && <LightRun level={level} ms={light} />}
            {flash.missed && (
              <MistakeMark key={flash.id} mistake={flash.missed} crossed={cellView(board, flash.missed.cell.r, flash.missed.cell.c).kind === 'x'} />
            )}
          </g>
        </g>
        <g className="game-clues" fontSize={font}>
          {level.cols.map((n, c) => clue('column', n, c, clues.cols[c]!))}
          {level.rows.map((n, r) => clue('row', n, r, clues.rows[r]!))}
        </g>
      </svg>
      {gains.map(({ id, value }) => (
        <span
          key={id}
          className="gain"
          aria-hidden="true"
          style={{ left: x + (value.cell.c + 0.5) * cell, top: Math.max(GAIN_ROOM, y + value.cell.r * cell) }}
        >
          +{value.points}
        </span>
      ))}
      {flash.missed && <div key={flash.id} className="mistake-glow" />}
      {zoomed && (
        <button type="button" className="fit-button" onClick={fit}>
          Fit
        </button>
      )}
    </div>
  )
}
