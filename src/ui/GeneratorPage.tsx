import { useMemo, useState } from 'react'
import { PlainBoard } from '../board/PlainBoard'
import { DEFAULT_KNOBS, type GenerateKnobs, type GenerateResult } from '../generator/generate'
import { boardFromLevel } from '../engine/setup'
import { validateLevel } from '../engine/validate'
import { requestLevel } from './generatorClient'

/** Grid sizes used by the 4 packs (SPEC §6.1). */
const SIZES: [number, number][] = [
  [8, 8],
  [9, 9],
  [10, 10],
  [10, 12],
  [11, 11],
  [12, 12],
  [12, 14],
  [12, 16],
]

interface Made {
  seed: number
  result: GenerateResult | null
}

function seconds(ms: number): string {
  return ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`
}

function LevelView({ made, solved }: { made: Made; solved: boolean }) {
  const level = made.result?.level
  const board = useMemo(() => (level ? boardFromLevel(level, { solved }) : null), [level, solved])
  if (!level || !board) return <p className="bad">Seed {made.seed}: no level found. Try another seed or loosen the knobs.</p>
  return <PlainBoard level={level} board={board} />
}

export function GeneratorPage() {
  const [size, setSize] = useState(7)
  const [seed, setSeed] = useState(1)
  const [knobs, setKnobs] = useState<GenerateKnobs>(DEFAULT_KNOBS)
  const [busy, setBusy] = useState<string | null>(null)
  const [current, setCurrent] = useState<Made | null>(null)
  const [batch, setBatch] = useState<Made[]>([])
  const [solved, setSolved] = useState(false)
  const [w, h] = SIZES[size]!

  const set = <K extends keyof GenerateKnobs>(key: K, value: GenerateKnobs[K]) => setKnobs((k) => ({ ...k, [key]: value }))

  async function generate(s: number) {
    setSeed(s)
    setBusy(`Generating seed ${s}…`)
    try {
      setCurrent({ seed: s, result: await requestLevel({ w, h, seed: s, knobs }) })
    } finally {
      setBusy(null)
    }
  }

  async function makeTen() {
    const made: Made[] = []
    setBatch([])
    for (let i = 0; i < 10; i++) {
      setBusy(`Generating ${i + 1} of 10…`)
      made.push({ seed: seed + i, result: await requestLevel({ w, h, seed: seed + i, knobs }) })
      setBatch([...made])
    }
    setBusy(null)
  }

  const level = current?.result?.level
  const stats = current?.result?.stats
  const check = level ? validateLevel(level) : null
  const batchTimes = batch.flatMap((m) => (m.result ? [m.result.stats.ms] : [])).sort((a, b) => a - b)

  return (
    <main className="debug">
      <header className="debug-header">
        <a href="/debug" className="debug-back">
          ‹ Levels
        </a>
        <h1>Debug · Generator</h1>
      </header>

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
        <button type="button" className="small" onClick={() => setSeed(Math.floor(Math.random() * 1_000_000))}>
          Random
        </button>
      </div>

      <details className="gen-knobs">
        <summary>Knobs</summary>
        <label>
          Coverage {Math.round(knobs.coverage[0] * 100)}–{Math.round(knobs.coverage[1] * 100)}%
          <span className="range-pair">
            <input type="range" min={0.3} max={0.65} step={0.01} value={knobs.coverage[0]} onChange={(e) => set('coverage', [Math.min(Number(e.target.value), knobs.coverage[1]), knobs.coverage[1]])} aria-label="Minimum coverage" />
            <input type="range" min={0.3} max={0.65} step={0.01} value={knobs.coverage[1]} onChange={(e) => set('coverage', [knobs.coverage[0], Math.max(Number(e.target.value), knobs.coverage[0])])} aria-label="Maximum coverage" />
          </span>
        </label>
        <label>
          Straightness {knobs.straightness.toFixed(2)} <small>(low = more turns)</small>
          <input type="range" min={0.05} max={0.9} step={0.05} value={knobs.straightness} onChange={(e) => set('straightness', Number(e.target.value))} />
        </label>
        <label>
          Longest straight {knobs.maxStraight} cells
          <input type="range" min={3} max={12} step={1} value={knobs.maxStraight} onChange={(e) => set('maxStraight', Number(e.target.value))} />
        </label>
        <label>
          Extra givens {knobs.extraGivens}
          <input type="range" min={0} max={8} step={1} value={knobs.extraGivens} onChange={(e) => set('extraGivens', Number(e.target.value))} />
        </label>
        <label className="check">
          <input type="checkbox" checked={knobs.lookAhead} onChange={(e) => set('lookAhead', e.target.checked)} />
          Look-ahead logic (fewer givens, harder)
        </label>
        <button type="button" className="small" onClick={() => setKnobs(DEFAULT_KNOBS)}>
          Reset knobs
        </button>
      </details>

      <div className="gen-actions">
        <button type="button" className="primary" disabled={!!busy} onClick={() => generate(seed)}>
          Generate
        </button>
        <button type="button" disabled={!!busy} onClick={() => generate(seed + 1)}>
          Next seed
        </button>
        <button type="button" disabled={!!busy} onClick={makeTen}>
          Make 10
        </button>
      </div>
      {busy && <p className="busy">{busy}</p>}

      {current && (
        <>
          <div className="segmented" role="tablist" aria-label="View">
            <button role="tab" aria-selected={!solved} onClick={() => setSolved(false)}>
              Puzzle
            </button>
            <button role="tab" aria-selected={solved} onClick={() => setSolved(true)}>
              Solution
            </button>
          </div>
          <LevelView made={current} solved={solved} />
          {level && stats && check && (
            <dl className="debug-info">
              <dt>Level</dt>
              <dd>
                {level.w}×{level.h} · seed {current.seed}
              </dd>
              <dt>Time</dt>
              <dd>{seconds(stats.ms)}</dd>
              <dt>Givens</dt>
              <dd>
                {level.givens.length} <small>(before trimming {stats.givensBeforeMinimising + knobs.extraGivens})</small>
              </dd>
              <dt>Track cells</dt>
              <dd>
                {check.trackCells} of {level.w * level.h} ({Math.round(((check.trackCells ?? 0) / (level.w * level.h)) * 100)}%)
              </dd>
              <dt>Turns</dt>
              <dd>{stats.turns}</dd>
              <dt>Routes tried</dt>
              <dd>{stats.routesTried}</dd>
              <dt>Logic runs</dt>
              <dd>{stats.solverCalls}</dd>
              <dt>Checker</dt>
              <dd className={check.ok ? 'ok' : 'bad'}>{check.ok ? '✓ valid, one solution' : check.errors.join('; ')}</dd>
            </dl>
          )}
        </>
      )}

      {batch.length > 0 && (
        <section>
          <h2 className="gen-batch-title">
            Batch · {batch.length} levels
            {batchTimes.length > 0 && ` · median ${seconds(batchTimes[batchTimes.length >> 1]!)} · slowest ${seconds(batchTimes[batchTimes.length - 1]!)}`}
          </h2>
          <div className="gen-batch">
            {batch.map((m) => (
              <button
                key={m.seed}
                type="button"
                className="gen-thumb"
                onClick={() => {
                  setCurrent(m)
                  setSeed(m.seed)
                  window.scrollTo({ top: 0 })
                }}
              >
                <LevelView made={m} solved />
                <span>
                  seed {m.seed}
                  {m.result && ` · ${seconds(m.result.stats.ms)} · ${m.result.level.givens.length} givens`}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
    </main>
  )
}
