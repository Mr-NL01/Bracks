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
  return (
    <Dialog name="Paused">
      <div className="pause">
        <h2>Paused</h2>
        <p>{title}</p>
        <button type="button" className="game-button main" onClick={onResume}>
          Resume
        </button>
        <div className="game-card-buttons">
          <a href="/" className="game-button" data-up>
            Home
          </a>
          <button type="button" className="game-button" disabled={!onRestart} onClick={onRestart}>
            Restart
          </button>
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
