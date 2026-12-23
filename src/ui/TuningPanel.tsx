import { useState } from 'react'
import { DEFAULT_TUNING } from '../data/config'
import { LIMITS, setTuning, useTuning } from './tuning'

const SLIDERS = [
  { key: 'doubleTapMs', name: 'Double tap time', low: 'fast', high: 'slow', show: (v: number) => `${v} ms` },
  { key: 'step', name: 'Slide into next cell', low: 'early', high: 'late', show: (v: number) => v.toFixed(2) },
  { key: 'turn', name: 'Help with straight lines', low: 'off', high: 'strong', show: (v: number) => v.toFixed(2) },
] as const

/** Hidden panel to tune the controls while playing (PLAN step 7). Changes work right away. */
export function TuningPanel({ onClose }: { onClose: () => void }) {
  const tuning = useTuning()
  const [copied, setCopied] = useState<'yes' | 'failed' | null>(null)
  const text = `Double tap ${tuning.doubleTapMs} ms, next cell ${tuning.step.toFixed(2)}, straight lines ${tuning.turn.toFixed(2)}, slide back ${tuning.back ? 'on' : 'off'}`
  const copy = () =>
    Promise.resolve()
      .then(() => navigator.clipboard.writeText(text))
      .then(
        () => setCopied('yes'),
        () => setCopied('failed'),
      )
  return (
    <section className="tuning" aria-label="Tuning">
      {SLIDERS.map(({ key, name, low, high, show }) => (
        <label key={key} className="tuning-row">
          <span>
            {name} <output>{show(tuning[key])}</output>
          </span>
          <span className="tuning-slider">
            <small>{low}</small>
            <input
              type="range"
              aria-label={name}
              {...LIMITS[key]}
              value={tuning[key]}
              onChange={(e) => setTuning({ [key]: Number(e.target.value) })}
            />
            <small>{high}</small>
          </span>
        </label>
      ))}
      <label className="tuning-check">
        <input type="checkbox" checked={tuning.back} onChange={(e) => setTuning({ back: e.target.checked })} />
        Slide back removes the last step
      </label>
      <div className="tuning-buttons">
        <button type="button" onClick={() => setTuning(DEFAULT_TUNING)}>
          Reset
        </button>
        <button type="button" onClick={copy}>
          {copied === 'yes' ? 'Copied' : 'Copy'}
        </button>
        <button type="button" onClick={onClose}>
          Done
        </button>
      </div>
      {copied === 'failed' && <p className="tuning-text">{text}</p>}
    </section>
  )
}
