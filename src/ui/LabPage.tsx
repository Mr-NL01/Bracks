import { useEffect, useMemo, useRef, useState } from 'react'
import { PlainBoard } from '../board/PlainBoard'
import type { Level } from '../engine/level'
import { boardAfter, solveByRules } from '../solver/rules'
import { TECHNIQUES, type TechniqueId, type Tier } from '../solver/techniques'
import { requestLevel } from './generatorClient'
import { loadReviews, reviewsAsText, saveReviews, type Review, type Reviews, type Vote } from './labReviews'
import { SIZES } from './sizes'

const TIERS: Tier[] = [1, 2, 3, 4]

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
        highlight={current && { line: current.line, cut: current.cut, focus: current.focus, cells: current.changes }}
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
            Start
          </button>
          <button type="button" disabled={step === 0} onClick={() => setStep(step - 1)}>
            Back
          </button>
          <button type="button" className="primary" disabled={step >= steps.length} onClick={() => setStep(step + 1)}>
            Next step
          </button>
          <button type="button" disabled={step >= steps.length} onClick={() => setStep(steps.length)}>
            End
          </button>
        </div>
      </div>

      <dl className="debug-info">
        <dt>Level</dt>
        <dd>
          {level.w}×{level.h} · seed {level.seed}
        </dd>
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

/** Browse the candidate pool: filter, step through, approve or reject, add a note. */
function PoolLab() {
  const [pool, setPool] = useState<Level[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [size, setSize] = useState('all')
  const [tier, setTier] = useState('all')
  const [show, setShow] = useState('all')
  const [currentId, setCurrentId] = useState<string | null>(null)
  const [reviews, setReviews] = useState<Reviews>(loadReviews)
  const [exported, setExported] = useState<{ text: string; copied: boolean } | null>(null)

  useEffect(() => {
    // Loaded only here, so the pool doesn't slow down the game itself.
    import('../data/pool.json').then(
      (m) => setPool(m.default as Level[]),
      () => setFailed(true),
    )
  }, [])

  if (failed) return <p className="bad">The level pool couldn't be loaded. Check your connection and reload the page.</p>
  if (!pool) return <p className="busy">Loading the pool…</p>

  const matches = (l: Level) =>
    (size === 'all' || `${l.w}x${l.h}` === size) &&
    (tier === 'all' || String(l.difficulty?.tier) === tier) &&
    (show === 'all' || (reviews[l.id]?.vote ?? 'open') === show)
  // The level on screen stays in the list after a vote, so it doesn't vanish under your thumb.
  const list = pool.filter((l) => l.id === currentId || matches(l))
  const index = Math.max(0, list.findIndex((l) => l.id === currentId))
  const level = list[index]
  const review = level && reviews[level.id]
  const votes = Object.values(reviews)

  const filter = (set: (v: string) => void) => (e: { target: { value: string } }) => {
    set(e.target.value)
    setCurrentId(null)
  }
  const update = (change: Review) => {
    if (!level) return
    const next = { ...reviews, [level.id]: { ...review, ...change } }
    setCurrentId(level.id)
    setReviews(next)
    setExported(null)
    saveReviews(next)
  }
  const vote = (v: Vote) => update({ vote: review?.vote === v ? undefined : v })
  const copy = async () => {
    const text = reviewsAsText(reviews)
    let copied = false
    try {
      await navigator.clipboard.writeText(text)
      copied = true
    } catch {
      // Not allowed or not supported: the text is shown below to copy by hand.
    }
    setExported({ text, copied })
  }

  return (
    <>
      <div className="gen-controls lab-filters">
        <label>
          Size
          <select value={size} onChange={filter(setSize)}>
            <option value="all">All</option>
            {SIZES.map(([w, h]) => (
              <option key={`${w}x${h}`} value={`${w}x${h}`}>
                {w}×{h}
              </option>
            ))}
          </select>
        </label>
        <label>
          Tier
          <select value={tier} onChange={filter(setTier)}>
            <option value="all">All</option>
            {TIERS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <label>
          Show
          <select value={show} onChange={filter(setShow)}>
            <option value="all">All</option>
            <option value="open">To review</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </label>
      </div>

      {!level && <p className="busy">No levels match these filters.</p>}
      {level && (
        <>
          <div className="lab-nav">
            <button type="button" className="small" disabled={index === 0} onClick={() => setCurrentId(list[index - 1]!.id)}>
              ‹ Previous
            </button>
            <span>
              {index + 1} of {list.length}
            </span>
            <button
              type="button"
              className="small"
              disabled={index >= list.length - 1}
              onClick={() => setCurrentId(list[index + 1]!.id)}
            >
              Next ›
            </button>
          </div>
          <div className="gen-actions">
            <button type="button" className="vote-yes" aria-pressed={review?.vote === 'approved'} onClick={() => vote('approved')}>
              ✓ Approve
            </button>
            <button type="button" className="vote-no" aria-pressed={review?.vote === 'rejected'} onClick={() => vote('rejected')}>
              ✕ Reject
            </button>
          </div>
          <Stepper key={level.id} level={level} />
          <label className="lab-note">
            Note for {level.id}
            <input
              type="text"
              value={review?.note ?? ''}
              placeholder="Optional"
              onChange={(e) => update({ note: e.target.value })}
            />
          </label>
        </>
      )}

      <div className="lab-nav">
        <span>
          {votes.filter((v) => v.vote === 'approved').length} approved · {votes.filter((v) => v.vote === 'rejected').length} rejected
        </span>
        <button type="button" className="small" onClick={copy}>
          Copy my picks
        </button>
      </div>
      {exported && (
        <>
          <p className="busy">{exported.copied ? 'Copied. Paste it in a comment.' : 'Select this text and copy it:'}</p>
          <textarea className="lab-export" readOnly rows={6} value={exported.text} aria-label="My picks" />
        </>
      )}
    </>
  )
}

/** Make a fresh level at a chosen tier. */
function NewLab() {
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
    <>
      <div className="segmented" role="tablist" aria-label="Tier">
        {TIERS.map((t) => (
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
    </>
  )
}

/** Level lab (PLAN steps 4 and 5): review the pool, or step through a fresh level. */
export function LabPage() {
  const [source, setSource] = useState<'pool' | 'new'>('pool')
  return (
    <main className="debug">
      <header className="debug-header">
        <a href="/debug/generator" className="debug-back">
          ‹ Generator
        </a>
        <h1>Debug · Level lab</h1>
      </header>
      <div className="segmented" role="tablist" aria-label="Source">
        <button role="tab" aria-selected={source === 'pool'} onClick={() => setSource('pool')}>
          Pool
        </button>
        <button role="tab" aria-selected={source === 'new'} onClick={() => setSource('new')}>
          New level
        </button>
      </div>
      {source === 'pool' ? <PoolLab /> : <NewLab />}
    </main>
  )
}
