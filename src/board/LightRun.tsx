import { memo, useMemo, type CSSProperties } from 'react'
import type { Level } from '../engine/level'
import { routeShape } from './track'

/** The light: a wide glow, a smaller one, and a bright core between the rails. Length in cells. */
const LIGHT = [
  { name: 'glow', tail: 2.2 },
  { name: 'halo', tail: 1.5 },
  { name: 'core', tail: 1 },
]

/**
 * A light that runs along the finished route; the sleepers it passes turn to gold (SPEC §9.3).
 * `ms` is how long it takes, or 0 to only show the end: a golden track.
 */
export const LightRun = memo(function LightRun({ level, ms }: { level: Level; ms: number }) {
  const { middle, length, cells } = useMemo(() => routeShape(level), [level])
  const light = ({ name, tail }: (typeof LIGHT)[number]) => (
    <path
      key={name}
      className={`light ${name}`}
      d={middle}
      pathLength={length}
      strokeDasharray={`${tail} ${2 * length}`}
      style={{ '--start': tail, '--stop': tail - length, '--run': `${ms}ms` } as CSSProperties}
    />
  )
  return (
    <g className={ms > 0 ? 'light-run' : 'light-run done'}>
      <g className="gold">
        {cells.map(({ sleepers, at }, i) => (
          <path key={i} d={sleepers.join('')} style={{ animationDelay: `${Math.round((at / length) * ms)}ms` }} />
        ))}
      </g>
      {ms > 0 && LIGHT.slice(0, 2).map(light)}
      {/* The rails again, on top of the golden sleepers and the glow. */}
      <path className="rails" d={cells.flatMap(({ rails }) => rails).join('')} />
      {ms > 0 && LIGHT.slice(2).map(light)}
    </g>
  )
})
