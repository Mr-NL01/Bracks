import type { Mistake } from '../engine/game'
import { baseline, crossPath } from './geometry'
import { DELTA } from '../engine/pieces'
import { DIGIT_HEIGHT, type Look } from './look'

/** Plays once over a cell where track was refused: the wrong piece shakes in red, then turns into an X. */
export function MistakeMark({ mistake, crossed, look }: { mistake: Mistake; crossed: boolean; look: Look }) {
  const { cell, side } = mistake
  const x = cell.c + 0.5
  const y = cell.r + 0.5
  return (
    <g className="mistake" data-mark="mistake">
      <rect className="mistake-cell" x={cell.c} y={cell.r} width={1} height={1} />
      <g className="mistake-piece">
        {side ? (
          <path d={`M ${x + DELTA[side].dc * 0.5} ${y + DELTA[side].dr * 0.5} L ${x} ${y}`} />
        ) : (
          <text x={x} y={baseline(y, 0.62, DIGIT_HEIGHT[look])} fontSize={0.62}>
            ?
          </text>
        )}
      </g>
      {crossed && <path className="mistake-cross" d={crossPath(cell.r, cell.c)} />}
    </g>
  )
}
