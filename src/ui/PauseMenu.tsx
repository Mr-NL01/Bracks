import { useState } from 'react'
import { Dialog } from './GameCards'
import { MotionSwitch, ThemeChoice } from './LookSettings'

interface PauseMenuProps {
  /** Which level this is. */
  title: string
  /** Starts the level over; without it, that is not possible now. */
  onRestart?: () => void
  onResume: () => void
  /** Endless only: where to choose the kind of levels. */
  generatorHref?: string
}

/**
 * The menu during a level (SPEC §8): only what you need while playing. Everything about the whole game,
 * such as resetting progress, is in the settings on Home.
 */
export function PauseMenu({ title, onRestart, onResume, generatorHref }: PauseMenuProps) {
  const [sure, setSure] = useState(false)
  if (sure && onRestart) {
    return (
      <Dialog key="restart" name="Restart level">
        <h2>Restart this level?</h2>
        <p>The board is cleared and the clock goes back to 0:00. Tickets you spent here do not come back.</p>
        <div className="game-card-buttons">
          <button type="button" className="game-button" onClick={() => setSure(false)}>
            Cancel
          </button>
          <button type="button" className="game-button main" onClick={onRestart}>
            Restart
          </button>
        </div>
      </Dialog>
    )
  }
  return (
    <Dialog key="pause" name="Paused">
      <div className="pause">
        <h2>Paused</h2>
        <p>{title}</p>
        <button type="button" className="game-button main" onClick={onResume}>
          Resume
        </button>
        <div className="game-card-buttons">
          <button type="button" className="game-button" disabled={!onRestart} onClick={() => setSure(true)}>
            Restart
          </button>
          <a href="/" className="game-button" data-up>
            Home
          </a>
        </div>
        {generatorHref && (
          <a href={generatorHref} className="game-button">
            Level generator
          </a>
        )}
        <h3>Dark mode</h3>
        <ThemeChoice />
        <MotionSwitch />
      </div>
    </Dialog>
  )
}
