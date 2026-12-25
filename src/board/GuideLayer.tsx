import { useEffect, useRef } from 'react'
import { GUIDE } from '../data/config'
import type { TutorialStep } from '../data/tutorial'
import type { Level } from '../engine/level'
import { reducedMotion } from '../ui/reducedMotion'
import { pathCells } from './guide'
import { HintLayer } from './HintLayer'

/** Shows a step of the tutorial on the board: where to look, and a finger that shows the move over and over. */
export function GuideLayer({ level, step, soft = false }: { level: Level; step: TutorialStep; soft?: boolean }) {
  const finger = useRef<SVGGElement>(null)
  const { move, line } = step
  const path = pathCells(step)
  const cells = step.cells?.map(([r, c]) => ({ r, c })) ?? path

  useEffect(() => {
    const el = finger.current
    if (!el || typeof el.animate !== 'function' || reducedMotion()) return
    const at = (i: number) => `translate(${step.path![i]![1] + 0.5}px, ${step.path![i]![0] + 0.5}px)`
    const steps = step.path!.length - 1
    const press = (offset: number, down: boolean, i = 0) => ({ offset, opacity: 1, transform: `${at(i)} scale(${down ? 0.75 : 1.15})` })
    const taps = move === 'double' ? [press(0.3, true), press(0.4, false), press(0.5, true), press(0.6, false)] : [press(0.4, true), press(0.55, false)]
    const slide = step.path!.map((_, i) => press(0.2 + (0.6 * i) / Math.max(1, steps), true, i))
    const frames = [
      { ...press(0, false), opacity: 0 },
      press(0.15, false),
      ...(steps > 0 ? slide : taps),
      { ...press(0.9, false, steps), opacity: 0 },
      { ...press(1, false, steps), opacity: 0 },
    ]
    const show = el.animate(frames, { duration: GUIDE.show + steps * GUIDE.perCell, iterations: Infinity })
    return () => show.cancel()
  }, [step, move])

  // Nothing to look at: the whole board stays bright.
  if (cells.length === 0 && !line) return null
  const last = path.at(-1)
  const before = path.at(-2)
  return (
    <>
      <HintLayer level={level} hint={{ line, cells, empty: [] }} soft={soft} />
      {path[0] && last && (
        <g className="guide-layer" data-testid="guide">
          {before && (
            <>
              <path className="guide-path" d={path.map(({ r, c }, i) => `${i ? 'L' : 'M'}${c + 0.5} ${r + 0.5}`).join('')} />
              <path
                className="guide-path"
                d="M-0.2 -0.2L0 0L-0.2 0.2"
                transform={`translate(${last.c + 0.5} ${last.r + 0.5}) rotate(${(Math.atan2(last.r - before.r, last.c - before.c) * 180) / Math.PI})`}
              />
            </>
          )}
          <g ref={finger} style={{ transform: `translate(${path[0].c + 0.5}px, ${path[0].r + 0.5}px)` }}>
            <circle className="guide-finger" r={0.34} />
          </g>
        </g>
      )}
    </>
  )
}
