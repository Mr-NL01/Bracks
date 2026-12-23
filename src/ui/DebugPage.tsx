import { useCallback, useEffect, useMemo, useState } from 'react'
import { PlainBoard } from '../board/PlainBoard'
import { boardUnitsWide } from '../board/geometry'
import { TEST_LEVELS } from '../data/testLevels'
import { boardFromLevel } from '../engine/setup'
import { validateLevel } from '../engine/validate'
import { pretendSolved } from './save'

/** Measures the rendered width of an element, live. */
function useWidth(): [(el: Element | null) => void, number] {
  const [el, setEl] = useState<Element | null>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(([entry]) => setWidth(entry?.contentRect.width ?? 0))
    ro.observe(el)
    return () => ro.disconnect()
  }, [el])
  return [useCallback((e: Element | null) => setEl(e), []), width]
}

export function DebugPage() {
  const [index, setIndex] = useState(0)
  const [solved, setSolved] = useState(false)
  const level = TEST_LEVELS[index]!
  const board = useMemo(() => boardFromLevel(level, { solved }), [level, solved])
  const check = useMemo(() => validateLevel(level), [level])
  const [svgRef, width] = useWidth()
  const [pretended, setPretended] = useState(0)
  const cellPx = width ? Math.round(width / boardUnitsWide(level.w)) : null

  return (
    <main className="debug">
      <header className="debug-header">
        <a href="/" className="debug-back">
          ‹ Home
        </a>
        <h1>Debug · Levels</h1>
        <a href="/debug/generator" className="debug-next">
          Generator ›
        </a>
      </header>
      <a href="/debug/board" className="board-link">
        Open the game board ›
      </a>
      <div className="gen-actions">
        {[30, 100].map((count) => (
          <button
            key={count}
            type="button"
            onClick={() => {
              pretendSolved(count)
              setPretended(count)
            }}
          >
            Pretend 1 to {count} are solved
          </button>
        ))}
      </div>
      <p className="busy">{pretended > 0 ? `Done: levels 1 to ${pretended} count as solved.` : 'This replaces your own progress.'}</p>

      <div className="segmented" role="tablist" aria-label="Level">
        {TEST_LEVELS.map((l, i) => (
          <button key={l.id} role="tab" aria-selected={i === index} onClick={() => setIndex(i)}>
            {l.w}×{l.h}
          </button>
        ))}
      </div>

      <div className="segmented" role="tablist" aria-label="View">
        <button role="tab" aria-selected={!solved} onClick={() => setSolved(false)}>
          Puzzle
        </button>
        <button role="tab" aria-selected={solved} onClick={() => setSolved(true)}>
          Solution
        </button>
      </div>

      <PlainBoard level={level} board={board} svgRef={svgRef} />

      <dl className="debug-info">
        <dt>Level</dt>
        <dd>{level.id}</dd>
        <dt>Cell size</dt>
        <dd>{cellPx ? `${cellPx} pt` : '…'}</dd>
        <dt>Track cells</dt>
        <dd>
          {check.trackCells} of {level.w * level.h} ({Math.round(((check.trackCells ?? 0) / (level.w * level.h)) * 100)}%)
        </dd>
        <dt>Givens</dt>
        <dd>{level.givens.length}</dd>
        <dt>Checker</dt>
        <dd className={check.ok ? 'ok' : 'bad'}>{check.ok ? '✓ valid' : check.errors.join('; ')}</dd>
      </dl>
    </main>
  )
}
