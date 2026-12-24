import { useState } from 'react'
import { buildDate, buildLabel } from './buildInfo'
import { Dialog } from './GameCards'
import { cameFrom, navigate } from './navigation'
import { reducedMotion } from './reducedMotion'
import { UpdateNotice } from './UpdateNotice'
import { THEMES, changeSettings, replayTutorial, resetProgress, useSave } from './save'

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
  // Follows the phone until the player chooses.
  const reduced = reducedMotion()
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
      <UpdateNotice />
      <div className="settings-list">
        <section>
          <h2>Dark mode</h2>
          <Choice name="Dark mode" options={THEMES} value={settings.theme} onChange={(theme) => changeSettings({ theme })} />
          <p>Auto follows your phone.</p>
        </section>
        <section>
          <button
            type="button"
            className="switch"
            role="switch"
            aria-checked={reduced}
            onClick={() => changeSettings({ motion: reduced ? 'full' : 'less' })}
          >
            Reduced motion
            <i />
          </button>
          <p>{reduced ? 'Calm fades only. Turn this off to see all animations.' : 'You see all animations.'} This only changes Bracks, not your phone.</p>
        </section>
        <section>
          <h2>Endless</h2>
          <a href="/settings/generator" className="game-button">
            Level generator
          </a>
          <p>Choose the size and the kind of levels.</p>
        </section>
        <section>
          <h2>Tutorial</h2>
          <button
            type="button"
            className="game-button"
            onClick={() => {
              replayTutorial()
              navigate('/level/1')
            }}
          >
            Play the tutorial again
          </button>
          <p>Levels 1 to 3, step by step. You keep your stars.</p>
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
        <Dialog name="Reset progress">
          <h2>Reset all progress?</h2>
          <p>This deletes your stars, best times, tickets, stats and unfinished levels. You can’t undo it.</p>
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
        </Dialog>
      )}
    </main>
  )
}
