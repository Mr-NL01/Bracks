import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Level } from '../engine/level'
import { GameScreen } from './GameScreen'
import { reducedMotion } from './reducedMotion'
import { PROGRESS, boardAt, sampleLevels, type Progress } from './boardSamples'

const LIST = '/debug/board'

function useSamples(): Level[] | 'loading' | 'failed' {
  const [levels, setLevels] = useState<Level[] | 'loading' | 'failed'>('loading')
  useEffect(() => {
    import('../data/pool.json').then(
      (m) => setLevels(sampleLevels(m.default as Level[])),
      () => setLevels('failed'),
    )
  }, [])
  return levels
}

function Waiting({ state }: { state: 'loading' | 'failed' | 'missing' }) {
  const text = {
    loading: 'Loading…',
    failed: "The levels couldn't be loaded. Check your connection and reload the page.",
    missing: 'This level does not exist.',
  }[state]
  return (
    <main className="debug">
      <p className={state === 'loading' ? 'busy' : 'bad'}>{text}</p>
      {state !== 'loading' && <a href={LIST}>All levels</a>}
    </main>
  )
}

/** Opens the game screen for a sample level (PLAN step 6): /debug/board/<number>/<progress>. */
export function BoardPage({ number, progress }: { number: number; progress: Progress }) {
  const levels = useSamples()
  // "Next level" goes on in place, so the levels can slide past; the address follows.
  const [current, setCurrent] = useState(number)
  const next = useCallback(() => {
    history.replaceState(null, '', `${LIST}/${current + 1}/${progress}`)
    setCurrent(current + 1)
  }, [current, progress])
  const level = Array.isArray(levels) ? levels[current - 1] : undefined
  const board = useMemo(() => level && boardAt(level, progress), [level, progress])
  if (!Array.isArray(levels)) return <Waiting state={levels} />
  if (!level || !board) return <Waiting state="missing" />
  return (
    <GameScreen
      key={`${level.id}/${progress}`}
      level={level}
      board={board}
      number={current}
      arriving={current !== number}
      saveAs={`${level.id}/${progress}`}
      // The samples have no packs yet, so their tier picks the colour.
      pack={level.difficulty?.tier}
      backHref={`${LIST}/${progress}`}
      nextHref={current < levels.length ? `${LIST}/${current + 1}/${progress}` : undefined}
      onNext={next}
      tunable
    />
  )
}

/** A list of every size and tier to open on the game board. */
export function BoardListPage({ initial = 'start' }: { initial?: Progress }) {
  const levels = useSamples()
  const [progress, setProgress] = useState<Progress>(initial)
  if (!Array.isArray(levels)) return <Waiting state={levels} />
  return (
    <main className="debug">
      <header className="debug-header">
        <a href="/debug" className="debug-back">
          ‹ Debug
        </a>
        <h1>Debug · Game board</h1>
      </header>
      <div className="segmented" role="tablist" aria-label="Progress">
        {PROGRESS.map((p) => (
          <button key={p} role="tab" aria-selected={p === progress} onClick={() => setProgress(p)}>
            {p[0]!.toUpperCase() + p.slice(1)}
          </button>
        ))}
      </div>
      {reducedMotion() && (
        <p className="busy">
          Reduce Motion is on for this phone, so most animations are left out. Turn it off in Settings → Accessibility → Motion.
        </p>
      )}
      <div className="board-list">
        {levels.map((l, i) => (
          <a key={l.id} href={`${LIST}/${i + 1}/${progress}`}>
            <strong>
              {l.w}×{l.h}
            </strong>
            <span>tier {l.difficulty?.tier}</span>
          </a>
        ))}
      </div>
    </main>
  )
}
