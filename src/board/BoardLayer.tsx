import { memo, type ReactNode } from 'react'
import type { Board } from '../engine/board'
import { cellView } from '../engine/board'
import type { Level } from '../engine/level'
import { baseline, crossPath } from './geometry'
import { portShape, trackShape, type TrackShape } from './track'

/** Tiles, track, X and `?` marks, in cell units (one cell = 1). */

/** Size of the `?` in a tile with track that is not connected yet. */
const QUESTION = 0.62
/** Space around each tile, and its rounded corners. */
const GAP = 0.025
const ROUND = 0.12

interface BoardLayerProps {
  level: Level
  board: Board
  /** Drawn on the cells but under the track, e.g. a highlight. */
  under?: ReactNode
}

function BoardLayerView({ level, board, under }: BoardLayerProps) {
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
          x={c + GAP}
          y={r + GAP}
          width={1 - 2 * GAP}
          height={1 - 2 * GAP}
          rx={ROUND}
        />,
      )
      const shape = trackShape(view, r, c)
      if (shape) tracks.push({ key, ...shape })
      if (view.kind === 'x') crosses.push(<path key={key} data-mark="x" d={crossPath(r, c)} />)
      if (unknown) {
        questions.push(
          <text key={key} x={c + 0.5} y={baseline(r + 0.5, QUESTION)} fontSize={QUESTION}>
            ?
          </text>,
        )
      }
    }
  }
  tracks.push({ key: 'entry', ...portShape(level.entry) }, { key: 'exit', ...portShape(level.exit) })
  return (
    <>
      <rect className="board-base" x={-0.06} y={-0.06} width={level.w + 0.12} height={level.h + 0.12} rx={0.2} />
      <g className="cells">{cells}</g>
      {under}
      <g className="crosses">{crosses}</g>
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
      <g className="questions">{questions}</g>
    </>
  )
}

/** Only redrawn when the level or board changes, so zooming stays smooth on 12×16. */
export const BoardLayer = memo(BoardLayerView)
