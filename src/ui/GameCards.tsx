import { HEARTS } from '../data/config'
import type { Game } from '../engine/game'

/** Shown when the last heart is gone (SPEC §4.3). */
export function OutOfHeartsCard({ game }: { game: Game }) {
  return (
    <section className="game-card late" role="dialog" aria-label="Out of hearts">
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
    </section>
  )
}
