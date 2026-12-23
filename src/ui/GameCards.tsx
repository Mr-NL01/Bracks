import { HEARTS } from '../data/config'
import { formatTime } from '../engine/clock'
import type { Game, GameView } from '../engine/game'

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

/** Simple message at the end; step 11 replaces it with the finish animation and stats page. */
export function SolvedCard({ game, view, nextHref }: { game: Game; view: GameView; nextHref?: string }) {
  const facts = [
    ['Time', formatTime(game.elapsed())],
    ['Mistakes', view.mistakes],
    ['Best combo', view.score.best > 1 ? `×${view.score.best}` : 'none'],
    ['Score', view.score.points],
  ]
  return (
    <section className="game-card" role="dialog" aria-label="Solved">
      <h2>Solved!</h2>
      <dl>
        {facts.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <div className="game-card-buttons">
        <button type="button" className="game-button" onClick={game.retry}>
          Play again
        </button>
        {nextHref && (
          <a className="game-button main" href={nextHref}>
            Next level
          </a>
        )}
      </div>
    </section>
  )
}
