import { ENDLESS } from '../data/config'
import { DEFAULT_ENDLESS, isAdvanced, type EndlessSettings } from '../generator/endless'
import { changeSettings, useSave } from './save'

/** The sliders for endless levels (SPEC §6.4). Saved right away; they count from the next level on. */
export function EndlessAdvancedPage() {
  const { generator } = useSave().settings
  const set = (change: Partial<EndlessSettings>) => changeSettings({ generator: { ...generator, ...change } })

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
    <main className="screen settings" data-pack={generator.difficulty}>
      <header className="screen-top">
        <a href="/endless" className="game-back" aria-label="Back" data-up>
          ‹
        </a>
        <h1>Advanced</h1>
        <span />
      </header>
      <div className="settings-list">
        {slider('coverage', 'Track on the board', `${generator.coverage} to ${generator.coverage + ENDLESS.coverageWidth}%`, 'More track makes a longer route.')}
        {slider('straightness', 'Straightness', `${generator.straightness}%`, 'Low gives many curves, high gives long straights.')}
        {slider('maxStraight', 'Longest straight', `${generator.maxStraight} cells`, 'No straight piece of track is longer than this.')}
        {slider('extraGivens', 'Extra given pieces', String(generator.extraGivens), 'More pieces at the start make it easier. A Hard level can become Medium.')}
        <section>
          <button
            type="button"
            className="game-button"
            disabled={!isAdvanced(generator)}
            onClick={() => {
              const { w, h, difficulty } = generator
              changeSettings({ generator: { ...DEFAULT_ENDLESS, w, h, difficulty } })
            }}
          >
            Reset to defaults
          </button>
          <p>These count for every size and difficulty.</p>
        </section>
      </div>
    </main>
  )
}
