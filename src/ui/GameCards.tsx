import type { ReactNode } from 'react'
import { HEARTS } from '../data/config'
import type { Game } from '../engine/game'

/** A question in the middle of the screen; the rest gets darker. */
export function Dialog({ name, late = false, children }: { name: string; late?: boolean; children: ReactNode }) {
  return (
    <div className={late ? 'dialog late' : 'dialog'}>
      <section className="game-card" role="dialog" aria-label={name}>
        {children}
      </section>
    </div>
  )
}

/** Shown when the last heart is gone (SPEC §4.3), once it has broken. */
export function OutOfHeartsCard({ game }: { game: Game }) {
  return (
    <Dialog name="Out of hearts" late>
      <h2>Out of hearts</h2>
      <p>Start over, or keep going with {HEARTS} new hearts. If you keep going, you can earn 1 star at most.</p>
      <div className="game-card-buttons">
        <button type="button" className="game-button" onClick={game.keepGoing}>
          Keep going
        </button>
        <button type="button" className="game-button main" onClick={game.retry}>
          Retry
        </button>
      </div>
    </Dialog>
  )
}
