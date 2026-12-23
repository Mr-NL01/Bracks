import { memo, type CSSProperties } from 'react'
import type { NewCell } from './news'
import type { TrackShape } from './track'

/** The track in one cell. Sleepers and rails are separate layers, so sleepers never cover a rail. */
export interface TrackCell {
  shape: TrackShape
  /** Middle of the cell. */
  x: number
  y: number
  /** Has both connections. */
  piece: boolean
  /** Set if the player just laid it: then it is drawn (SPEC §9.2). */
  fresh?: NewCell
}

const ms = (v: number) => `${Math.round(v)}ms`

/** Animation settings for app.css; a new piece bounces once it is complete. */
function groupProps({ x, y, piece, fresh }: TrackCell) {
  const g = fresh?.growth
  if (!g) return {}
  return {
    className: piece ? 'grow piece' : 'grow',
    style: {
      '--from': g.reverse ? g.start - 1 : 1 - g.start,
      '--delay': ms(g.delay),
      '--ms': ms(g.ms),
      '--end': ms(g.delay + g.ms),
      transformOrigin: `${x}px ${y}px`,
    } as CSSProperties,
  }
}

export const Rails = memo(function Rails(cell: TrackCell) {
  return (
    <g {...groupProps(cell)}>
      {cell.shape.rails.map((d, i) => (
        <path key={i} d={d} pathLength={1} />
      ))}
    </g>
  )
})

export const Sleepers = memo(function Sleepers(cell: TrackCell) {
  const { shape, fresh } = cell
  const g = fresh?.growth
  if (!g) return <path d={shape.sleepers.join('')} />
  return (
    <g {...groupProps(cell)}>
      {shape.sleepers.map((d, i) => {
        // Each one drops in when the rails get there; those that were already there stay put.
        const along = (i + 0.5) / shape.sleepers.length
        const at = g.reverse ? 1 - along : along
        if (at < g.start) return <path key={i} d={d} />
        const delay = g.delay + ((at - g.start) / (1 - g.start)) * g.ms
        return <path key={i} d={d} className="drop" style={{ '--delay': ms(delay) } as CSSProperties} />
      })}
    </g>
  )
})
