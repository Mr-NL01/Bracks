import type { ReactNode } from 'react'
import { HEARTS, TICKETS } from '../data/config'
import { Tickets } from './icons'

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

interface OutOfHeartsProps {
  /** What the player has; without it, keeping going is free (debug boards). */
  tickets?: number
  onKeepGoing: () => void
  onRetry: () => void
}

/** Shown when the last heart is gone (SPEC §4.3), once it has broken. New hearts cost tickets. */
export function OutOfHeartsCard({ tickets, onKeepGoing, onRetry }: OutOfHeartsProps) {
  const price = tickets === undefined ? 0 : TICKETS.keepGoing
  const enough = price === 0 || tickets! >= price
  return (
    <Dialog name="Out of hearts" late>
      <h2>Out of hearts</h2>
      <p>Start over, or keep your board and go on with {HEARTS} new hearts. Then you can earn 1 star at most.</p>
      {price > 0 && (
        <p>
          You have <Tickets count={tickets!} />
          {enough ? '.' : ', and new hearts cost '}
          {!enough && <Tickets count={price} />}
          {!enough && '.'}
        </p>
      )}
      <div className="game-card-buttons">
        <button type="button" className="game-button" disabled={!enough} onClick={onKeepGoing}>
          Keep going {price > 0 && <Tickets count={price} />}
        </button>
        <button type="button" className="game-button main" onClick={onRetry}>
          Retry
        </button>
      </div>
    </Dialog>
  )
}
