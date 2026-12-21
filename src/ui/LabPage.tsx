import { useEffect, useMemo, useRef, useState } from 'react'
import { PlainBoard } from '../board/PlainBoard'
import type { Level } from '../engine/level'
import { boardAfter, solveByRules } from '../solver/rules'
import { TECHNIQUES, type TechniqueId, type Tier } from '../solver/techniques'
import { requestLevel } from './generatorClient'
import { SIZES } from './sizes'

function Stepper({ level }: { level: Level }) {
  const [step, setStep] = useState(0)
  const solved = useMemo(() => solveByRules(level), [level])
  const { steps, difficulty } = solved
  const board = useMemo(() => boardAfter(level, steps, step), [level, steps, step])
  const current = step > 0 ? steps[step - 1] : undefined
  const panel = useRef<HTMLDivElement>(null)

  // On tall boards, scroll so the panel doesn't cover the cells of this step.
  useEffect(() => {
    const rects = [...document.querySelectorAll('.lit-cell')].map((el) => el.getBoundingClientRect())
    if (step === 0 || rects.length === 0 || !panel.current) return
    const top = Math.min(...rects.map((b) => b.top))
    const bottom = Math.max(...rects.map((b) => b.bottom))
    const limit = panel.current.getBoundingClientRect().top
    if (top < 0) window.scrollBy(0, top - 8)
    else if (bottom > limit) window.scrollBy(0, Math.min(bottom - limit + 8, top))
  }, [step])

  const counts = new Map<TechniqueId, number>()
  for (const s of steps) counts.set(s.technique, (counts.get(s.technique) ?? 0) + 1)

  return (
    <>
      <PlainBoard
        level={level}
        board={board}
        highlight={current && { line: current.line, focus: current.focus, cells: current.changes }}
      />

      <div className="lab-panel" ref={panel}>
        <div className="lab-card" aria-live="polite">
          <span className="lab-count">
            Step {step} of {steps.length}
            {step === steps.length && solved.solved && ' · solved'}
          </span>
          {current ? (
            <>
              <strong>
                {TECHNIQUES[current.technique].title} <small>tier {TECHNIQUES[current.technique].tier}</small>
              </strong>
              <p>{current.text}</p>
            </>
          ) : (
            <p>Press Next step to see the first deduction.</p>
          )}
        </div>
        <div className="gen-actions">
          <button type="button" disabled={step === 0} onClick={() => setStep(0)}>
            Restart
          </button>
          <button type="button" disabled={step === 0} onClick={() => setStep(step - 1)}>
            Back
          </button>
          <button type="button" className="primary" disabled={step >= steps.length} onClick={() => setStep(step + 1)}>
            Next step
          </button>
        </div>
      </div>

      <dl className="debug-info">
        <dt>Tier</dt>
        <dd>{difficulty?.tier ?? 'not solved by these techniques'}</dd>
        <dt>Score</dt>
        <dd>{difficulty?.score ?? '…'}</dd>
        <dt>Givens</dt>
        <dd>{level.givens.length}</dd>
        {(Object.keys(TECHNIQUES) as TechniqueId[])
          .filter((t) => counts.has(t))
          .map((t) => (
            <div key={t} className="lab-technique">
              <dt>{TECHNIQUES[t].title}</dt>
              <dd>
                {counts.get(t)}× <small>tier {TECHNIQUES[t].tier}</small>
              </dd>
            </div>
          ))}
      </dl>
    </>
  )
}

/** Level lab (PLAN step 4): step through the rule solver's reasoning, one deduction at a time. */
export function LabPage() {
  const [size, setSize] = useState(0)
  const [tier, setTier] = useState<Tier>(1)
  const [seed, setSeed] = useState(1)
  const [made, setMade] = useState<{ key: string; level: Level | null } | null>(null)
  const [w, h] = SIZES[size]!
  const key = `${w}x${h}-${tier}-${seed}`

  useEffect(() => {
    let stale = false
    requestLevel({ w, h, seed, knobs: { logic: tier } }).then(
      (res) => !stale && setMade({ key, level: res?.level ?? null }),
      () => !stale && setMade({ key, level: null }),
    )
    return () => {
      stale = true
    }
  }, [w, h, seed, tier, key])

  const ready = made?.key === key

  return (
    <main className="debug">
      <header className="debug-header">
        <a href="/debug/generator" className="debug-back">
          ‹ Generator
        </a>
        <h1>Debug · Level lab</h1>
      </header>

      <div className="segmented" role="tablist" aria-label="Tier">
        {([1, 2] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tier === t} onClick={() => setTier(t)}>
            Tier {t}
          </button>
        ))}
      </div>

      <div className="gen-controls">
        <label>
          Size
          <select value={size} onChange={(e) => setSize(Number(e.target.value))}>
            {SIZES.map(([sw, sh], i) => (
              <option key={i} value={i}>
                {sw}×{sh}
              </option>
            ))}
          </select>
        </label>
        <label>
          Seed
          <input type="number" inputMode="numeric" value={seed} onChange={(e) => setSeed(Number(e.target.value) || 0)} />
        </label>
        <button type="button" className="small" onClick={() => setSeed(seed + 1)}>
          Next level
        </button>
      </div>

      {!ready && <p className="busy">Making a level…</p>}
      {ready && !made.level && <p className="bad">No level found for this seed. Try the next one.</p>}
      {ready && made.level && <Stepper key={key} level={made.level} />}
    </main>
  )
}
