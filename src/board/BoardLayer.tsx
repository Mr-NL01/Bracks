import { memo, type CSSProperties, type ReactNode } from 'react'
import type { Board } from '../engine/board'
import { cellView, type CellView } from '../engine/board'
import type { Level } from '../engine/level'
import { baseline, crossStrokes } from './geometry'
import type { NewCell } from './news'
import { portShape, trackShape } from './track'
import { Rails, Sleepers, type TrackCell } from './TrackLayer'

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
  /** What the player just did, to animate. By cell number (row × width + column). */
  fresh?: ReadonlyMap<number, NewCell>
}

const NOTHING: ReadonlyMap<number, NewCell> = new Map()

/** The same object for the same track in the same cell, so cells that didn't change are skipped when drawing. */
const shapes = new Map<string, ReturnType<typeof trackShape>>()
function shapeOf(view: CellView, r: number, c: number) {
  const key = `${r},${c},${view.kind === 'piece' ? view.piece : view.kind === 'stub' ? view.side : ''}`
  if (!shapes.has(key)) shapes.set(key, trackShape(view, r, c))
  return shapes.get(key)!
}

function BoardLayerView({ level, board, under, fresh = NOTHING }: BoardLayerProps) {
  const given = new Set(level.givens.map((g) => `${g.r},${g.c}`))
  const cells = []
  const tracks: (TrackCell & { id: string })[] = []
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
          // The order in which the cells of a new level appear: from the top left corner.
          style={{ '--turn': r + c } as CSSProperties}
        />,
      )
      const news = fresh.get(r * level.w + c)
      // A new id makes a new element, which starts its animation from the beginning.
      const id = news ? `${key}/${news.id}` : key
      const shape = shapeOf(view, r, c)
      if (shape) tracks.push({ id, shape, x: c + 0.5, y: r + 0.5, piece: view.kind === 'piece', fresh: news })
      if (view.kind === 'x') {
        crosses.push(
          <g key={id} data-mark="x" className={news && 'draw'}>
            {crossStrokes(r, c).map((d, i) => (
              <path key={i} d={d} pathLength={1} />
            ))}
          </g>,
        )
      }
      if (unknown) {
        questions.push(
          <text key={id} className={news && 'pop'} style={{ transformOrigin: `${c + 0.5}px ${r + 0.5}px` }} x={c + 0.5} y={baseline(r + 0.5, QUESTION)} fontSize={QUESTION}>
            ?
          </text>,
        )
      }
    }
  }
  const ports = [portShape(level.entry), portShape(level.exit)]
  return (
    <>
      <rect className="board-base" x={-0.06} y={-0.06} width={level.w + 0.12} height={level.h + 0.12} rx={0.2} />
      <g className="cells">{cells}</g>
      {under}
      <g className="crosses">{crosses}</g>
      <g className="sleepers">
        {ports.map(({ sleepers }, i) => (
          <path key={i} d={sleepers.join('')} />
        ))}
        {tracks.map(({ id, ...cell }) => (
          <Sleepers key={id} {...cell} />
        ))}
      </g>
      <g className="rails">
        {ports.map(({ rails }, i) => (
          <path key={i} d={rails.join('')} />
        ))}
        {tracks.map(({ id, ...cell }) => (
          <Rails key={id} {...cell} />
        ))}
      </g>
      <g className="questions">{questions}</g>
    </>
  )
}

/** Only redrawn when the level or board changes, so zooming stays smooth on 12×16. */
export const BoardLayer = memo(BoardLayerView)
