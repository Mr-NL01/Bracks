import { ENDLESS } from '../data/config'
import { DEFAULT_ENDLESS, settingsKey, type EndlessSettings } from '../generator/endless'
import { cameFrom, navigate } from './navigation'
import { changeSettings, dropEndless, useSave } from './save'
import { SIZES } from './sizes'

/** The settings for endless levels (SPEC §6.4). Saved right away; they count from the next level on. */
export function GeneratorSettingsPage() {
  const { settings, endless } = useSave()
  const { generator } = settings
  const set = (change: Partial<EndlessSettings>) => changeSettings({ generator: { ...generator, ...change } })
  const unfinished = endless.now?.game

  const slider = (key: keyof typeof ENDLESS.ranges, name: string, value: string, about: string) => (
    <section>
      <label className="slider">
        <span>
          {name} <strong>{value}</strong>
        </span>
        <input type="range" {...ENDLESS.ranges[key]} value={generator[key]} aria-valuetext={value} onChange={(e) => set({ [key]: Number(e.target.value) })} />
      </label>
      <p>{about}</p>
    </section>
  )

  return (
    <main className="screen settings">
      <header className="screen-top">
        <a href={cameFrom() ?? '/settings'} className="game-back" aria-label="Back" data-up>
          ‹
        </a>
        <h1>Level generator</h1>
        <span />
      </header>
      <div className="settings-list">
        <section>
          <h2>Size</h2>
          <div className="sizes" role="group" aria-label="Size">
            {SIZES.map(([w, h]) => (
              <button key={`${w}x${h}`} type="button" aria-pressed={w === generator.w && h === generator.h} onClick={() => set({ w, h })}>
                {w}×{h}
              </button>
            ))}
          </div>
        </section>
        {slider('coverage', 'Track on the board', `${generator.coverage} to ${generator.coverage + ENDLESS.coverageWidth}%`, 'More track makes a longer route.')}
        {slider('straightness', 'Straightness', `${generator.straightness}%`, 'Low gives many curves, high gives long straights.')}
        {slider('maxStraight', 'Longest straight', `${generator.maxStraight} cells`, 'No straight piece of track is longer than this.')}
        {slider('extraGivens', 'Extra given pieces', String(generator.extraGivens), 'More pieces at the start make it easier.')}
        <section>
          <button type="button" className="switch" role="switch" aria-checked={generator.lookAhead} onClick={() => set({ lookAhead: !generator.lookAhead })}>
            Look-ahead
            <i />
          </button>
          <p>{generator.lookAhead ? 'Some steps need thinking ahead: “if this were track, then…”' : 'Easier: no thinking ahead, but more given pieces.'}</p>
        </section>
        <section>
          <button
            type="button"
            className="game-button"
            disabled={settingsKey(generator) === settingsKey(DEFAULT_ENDLESS)}
            onClick={() => changeSettings({ generator: DEFAULT_ENDLESS })}
          >
            Reset to defaults
          </button>
        </section>
      </div>
      <footer className="settings-go">
        <button
          type="button"
          className="game-button main"
          onClick={() => {
            dropEndless()
            navigate('/endless')
          }}
        >
          Play a new level
        </button>
        {unfinished && <p>This replaces your unfinished endless level.</p>}
      </footer>
    </main>
  )
}
