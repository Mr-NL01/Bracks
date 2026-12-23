import type { CSSProperties } from 'react'
import type { Level } from '../engine/level'

/** Width of the band of light, in cells. */
const BAND = 2.5

/** A light that sweeps once along every row and column that just became full (SPEC §9.2). */
export function Shimmer({ level, lines }: { level: Level; lines: ReadonlyMap<string, number> }) {
  if (lines.size === 0) return null
  return (
    <g className="shimmer">
      {(['row', 'column'] as const).map((kind) => (
        <linearGradient key={kind} id={`shine-${kind}`} x2={kind === 'row' ? 1 : 0} y2={kind === 'row' ? 0 : 1}>
          <stop offset="0" stopOpacity={0} />
          <stop offset="0.5" />
          <stop offset="1" stopOpacity={0} />
        </linearGradient>
      ))}
      {[...lines].map(([line, id]) => {
        const row = line.startsWith('row')
        const i = Number(line.slice(row ? 3 : 6))
        const length = row ? level.w : level.h
        const travel = `${length + BAND}px`
        return (
          // Its own small drawing, so the light stays inside the line.
          <svg key={`${line}/${id}`} x={row ? 0 : i} y={row ? i : 0} width={row ? level.w : 1} height={row ? 1 : level.h}>
            <rect
              x={row ? -BAND : 0}
              y={row ? 0 : -BAND}
              width={row ? BAND : 1}
              height={row ? 1 : BAND}
              fill={`url(#shine-${row ? 'row' : 'column'})`}
              style={{ '--x': row ? travel : '0px', '--y': row ? '0px' : travel } as CSSProperties}
            />
          </svg>
        )
      })}
    </g>
  )
}
