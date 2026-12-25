import type { ReactNode } from 'react'
import { TICKETS } from '../data/config'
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

/** Shown when the last heart is gone (SPEC §4.3), once it has broken. The two buttons say it all: with too few tickets, it is `8/10`. */
export function OutOfHeartsCard({ tickets, onKeepGoing, onRetry }: OutOfHeartsProps) {
  const price = tickets === undefined ? 0 : TICKETS.keepGoing
  const enough = price === 0 || tickets! >= price
  return (
    <Dialog name="Out of hearts" late>
      <h2>Out of hearts</h2>
      <div className="game-card-buttons stacked">
        <button type="button" className="game-button" disabled={!enough} onClick={onKeepGoing}>
          Keep going {price > 0 && <Tickets count={enough ? price : tickets!} of={enough ? undefined : price} />}
        </button>
        <button type="button" className="game-button main" onClick={onRetry}>
          Retry
        </button>
      </div>
    </Dialog>
  )
}
