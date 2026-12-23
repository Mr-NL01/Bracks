import { useState } from 'react'
import { buildDate, buildLabel } from './buildInfo'
import { cameFrom } from './navigation'
import { phoneReducesMotion } from './reducedMotion'
import { MOTIONS, THEMES, changeSettings, resetProgress, useSave } from './save'

function Choice<T extends string>({ name, options, value, onChange }: { name: string; options: readonly T[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="segmented" role="group" aria-label={name}>
      {options.map((option) => (
        <button key={option} type="button" aria-pressed={option === value} onClick={() => onChange(option)}>
          {option[0]!.toUpperCase() + option.slice(1)}
        </button>
      ))}
    </div>
  )
}

/** Settings (SPEC §8). Every change works right away and is saved. */
export function SettingsPage() {
  const { settings } = useSave()
  const [reset, setReset] = useState<'ask' | 'done' | null>(null)
  return (
    <main className="screen settings">
      <header className="screen-top">
        <a href={cameFrom() ?? '/'} className="game-back" aria-label="Back" data-up>
          ‹
        </a>
        <h1>Settings</h1>
        <span />
      </header>
      <div className="settings-list">
        <section>
          <h2>Dark mode</h2>
          <Choice name="Dark mode" options={THEMES} value={settings.theme} onChange={(theme) => changeSettings({ theme })} />
          <p>Auto follows your phone.</p>
        </section>
        <section>
          <h2>Animations</h2>
          <Choice name="Animations" options={MOTIONS} value={settings.motion} onChange={(motion) => changeSettings({ motion })} />
          <p>
            {settings.motion === 'auto' && phoneReducesMotion()
              ? 'Reduce Motion is on for your phone, so you see fewer animations. Choose Full to see them all.'
              : 'Auto follows your phone. Less shows calm fades only.'}
          </p>
        </section>
        <section>
          <h2>Progress</h2>
          <button type="button" className="game-button danger" onClick={() => setReset('ask')}>
            Reset progress
          </button>
          <p role="status">{reset === 'done' ? 'Your progress is reset.' : ''}</p>
        </section>
      </div>
      <footer className="build">
        <div>Build {buildLabel(__BUILD_INFO__)}</div>
        <div>{buildDate(__BUILD_INFO__)}</div>
        <a href="/debug">Debug</a>
      </footer>
      {reset === 'ask' && (
        <div className="backdrop">
          <section className="game-card" role="dialog" aria-label="Reset progress">
            <h2>Reset all progress?</h2>
            <p>This deletes your stars, best times and unfinished levels. You can’t undo it.</p>
            <div className="game-card-buttons">
              <button type="button" className="game-button" onClick={() => setReset(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="game-button danger"
                onClick={() => {
                  resetProgress()
                  setReset('done')
                }}
              >
                Reset
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  )
}
