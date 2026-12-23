import { memo, useEffect, useMemo, useRef, type CSSProperties } from 'react'
import type { Level } from '../engine/level'
import { routeShape } from './track'

/** The trail behind the twinkle: a soft glow, and a bright line between the rails. Length in cells. */
const TRAIL = { halo: 1.6, core: 1.1 }

/** A star with four thin points, around (0, 0). */
const twinkle = (size: number) => {
  const waist = size * 0.16
  return `M0 ${-size}Q${waist / 2} ${-waist / 2} ${size} 0Q${waist / 2} ${waist / 2} 0 ${size}Q${-waist / 2} ${waist / 2} ${-size} 0Q${-waist / 2} ${-waist / 2} 0 ${-size}Z`
}
const HEAD = twinkle(0.95)
const SPARK = twinkle(0.34)
/** Where the sparks stay behind, next to the middle of the track; one every other cell. */
const SPARKS: [number, number][] = [[0.3, -0.26], [-0.28, 0.2], [0.18, 0.32], [-0.22, -0.3], [0.34, 0.08]]

/**
 * A twinkle that rides along the finished route and leaves sparks behind; the sleepers it passes turn
 * to gold (SPEC §9.3). `ms` is how long it takes, or 0 to only show the end: a golden track.
 */
export const LightRun = memo(function LightRun({ level, ms }: { level: Level; ms: number }) {
  const { middle, length, cells, points } = useMemo(() => routeShape(level), [level])
  const rider = useRef<SVGGElement>(null)

  useEffect(() => {
    const el = rider.current
    if (ms <= 0 || typeof el?.animate !== 'function') return
    // Offsets follow the length of the track, so the twinkle keeps up with the trail through corners.
    let far = 0
    const along = points.map(([x, y], i) => {
      const [px, py] = points[i - 1] ?? [x, y]
      far += Math.hypot(x - px, y - py)
      return { x, y, far }
    })
    const ride = el.animate(
      along.map((p) => ({ transform: `translate(${p.x}px, ${p.y}px)`, offset: p.far / far })),
      { duration: ms, easing: 'linear', fill: 'both' },
    )
    return () => ride.cancel()
  }, [points, ms])

  const trail = (name: keyof typeof TRAIL) => (
    <path
      className={`light ${name}`}
      d={middle}
      pathLength={length}
      strokeDasharray={`${TRAIL[name]} ${2 * length}`}
      style={{ '--start': TRAIL[name], '--stop': TRAIL[name] - length } as CSSProperties}
    />
  )
  const delay = (at: number) => ({ animationDelay: `${Math.round((at / length) * ms)}ms` })
  return (
    <g className={ms > 0 ? 'light-run' : 'light-run done'} style={{ '--run': `${ms}ms` } as CSSProperties}>
      <g className="gold">
        {cells.map(({ sleepers, at }, i) => (
          <path key={i} d={sleepers.join('')} style={delay(at)} />
        ))}
      </g>
      {ms > 0 && trail('halo')}
      {/* The rails again, on top of the golden sleepers and the glow. */}
      <path className="rails" d={cells.flatMap(({ rails }) => rails).join('')} />
      {ms > 0 && (
        <>
          {trail('core')}
          {cells.map(({ at }, i) => {
            if (i % 2) return null
            const [x, y] = points[(i * (points.length - 1)) / cells.length + 2]!
            const [dx, dy] = SPARKS[(i / 2) % SPARKS.length]!
            return (
              <g key={i} transform={`translate(${x + dx} ${y + dy})`}>
                <path className="spark" d={SPARK} style={delay(at)} />
              </g>
            )
          })}
          <g ref={rider}>
            <g className="twinkle">
              <circle r={0.5} />
              <path d={HEAD} />
            </g>
          </g>
        </>
      )}
    </g>
  )
})
