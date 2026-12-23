import { memo, type ReactNode } from 'react'
import type { Board } from '../engine/board'
import { cellView } from '../engine/board'
import type { Level } from '../engine/level'
import { baseline, crossPath } from './geometry'
import { DIGIT_HEIGHT, type Look } from './look'
import { portShape, trackShape, type TrackShape } from './track'

/**
 * Cells, track, X and `?` marks, in cell units (one cell = 1), in one of two styles:
 * wood = rails on sleepers over separate tiles, modern = one line over a thin grid.
 */

/** Size of the `?` in a tile with track that is not connected yet. */
const QUESTION = 0.62
/** Wood: space around each tile, and its rounded corners. */
const GAP = 0.025
const ROUND = 0.12

interface BoardLayerProps {
  level: Level
  board: Board
  look: Look
  /** Drawn on the cells but under the track, e.g. a highlight. */
  under?: ReactNode
}

function BoardLayerView({ level, board, look, under }: BoardLayerProps) {
  const wood = look === 'wood'
  const given = new Set(level.givens.map((g) => `${g.r},${g.c}`))
  const cells = []
  const tracks: (TrackShape & { key: string })[] = []
  const crosses = []
  const questions = []
  for (let r = 0; r < level.h; r++) {
    for (let c = 0; c < level.w; c++) {
      const key = `${r},${c}`
      const view = cellView(board, r, c)
      const unknown = view.kind === 'unknownTrack'
      cells.push(
        <rect
          key={key}
          className={given.has(key) ? 'cell given' : unknown ? 'cell unknown' : 'cell'}
          data-mark={unknown ? 'unknown' : undefined}
          x={wood ? c + GAP : c}
          y={wood ? r + GAP : r}
          width={wood ? 1 - 2 * GAP : 1}
          height={wood ? 1 - 2 * GAP : 1}
          rx={wood ? ROUND : 0}
        />,
      )
      const shape = trackShape(view, r, c)
      if (shape) tracks.push({ key, ...shape })
      if (view.kind === 'x') crosses.push(<path key={key} data-mark="x" d={crossPath(r, c)} />)
      if (unknown) {
        questions.push(
          <text key={key} x={c + 0.5} y={baseline(r + 0.5, QUESTION, DIGIT_HEIGHT[look])} fontSize={QUESTION}>
            ?
          </text>,
        )
      }
    }
  }
  tracks.push({ key: 'entry', ...portShape(level.entry) }, { key: 'exit', ...portShape(level.exit) })
  return (
    <>
      {wood && <rect className="board-base" x={-0.06} y={-0.06} width={level.w + 0.12} height={level.h + 0.12} rx={0.2} />}
      <g className="cells">{cells}</g>
      {!wood && <rect className="board-edge" width={level.w} height={level.h} />}
      {under}
      <g className="crosses">{crosses}</g>
      {wood ? (
        <>
          <g className="sleepers">
            {tracks.map(({ key, sleepers }) => (
              <path key={key} d={sleepers} />
            ))}
          </g>
          <g className="rails">
            {tracks.map(({ key, rails }) => (
              <path key={key} d={rails} />
            ))}
          </g>
        </>
      ) : (
        <g className="line">
          {tracks.map(({ key, middle }) => (
            <path key={key} d={middle} />
          ))}
        </g>
      )}
      <g className="questions">{questions}</g>
    </>
  )
}

/** Only redrawn when the level, board or style changes, so zooming stays smooth on 12×16. */
export const BoardLayer = memo(BoardLayerView)
