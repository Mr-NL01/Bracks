import { useState } from 'react'
import { buildDate, buildLabel, isReleased } from './buildInfo'
import { Dialog } from './GameCards'
import { InstallTip } from './InstallTip'
import { MotionSwitch, ThemeChoice } from './LookSettings'
import { cameFrom, navigate } from './navigation'
import { reducedMotion } from './reducedMotion'
import { UpdateNotice } from './UpdateNotice'
import { replayTutorial, resetProgress, useSave } from './save'

/** Settings (SPEC §8), opened from Home; a level has its own short menu. Every change works right away and is saved. */
export function SettingsPage() {
  useSave()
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
        <InstallTip />
        <section>
          <h2>Dark mode</h2>
          <ThemeChoice />
          <p>Auto follows your phone settings.</p>
        </section>
        <section>
          <MotionSwitch />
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
          <a href="/settings/backup" className="game-button">
            Backup
          </a>
          <p>Keep your progress safe, or move it to another phone.</p>
          <button type="button" className="game-button danger" onClick={() => setReset('ask')}>
            Reset progress
          </button>
          <p role="status">{reset === 'done' ? 'Your progress is reset.' : ''}</p>
        </section>
      </div>
      <footer className="build">
        <div>
          Version {__BUILD_INFO__.version} · {buildLabel(__BUILD_INFO__)}
        </div>
        <div>{buildDate(__BUILD_INFO__)}</div>
        {/* Its buttons can wipe your progress, so it's only for previews. */}
        {!isReleased(__BUILD_INFO__) && <a href="/debug">Debug</a>}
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
