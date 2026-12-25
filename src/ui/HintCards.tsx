import type { Ref } from 'react'
import { TICKETS } from '../data/config'
import type { Hint } from '../solver/hint'
import { Dialog } from './GameCards'
import { Tickets } from './icons'

interface HintMenuProps {
  tickets: number
  /** The Smart Hint for this board is paid for already. */
  paid: boolean
  /** In the first levels hints are free. */
  practice: boolean
  onSmart: () => void
  onReveal: () => void
  onClose: () => void
}

/** Choosing a hint (SPEC §5). Nothing is paid until one is picked, so a tap by accident costs nothing. */
export function HintMenu({ tickets, paid, practice, onSmart, onReveal, onClose }: HintMenuProps) {
  const enough = practice || tickets >= TICKETS.hint
  const price = practice ? <em>Free</em> : <Tickets count={TICKETS.hint} />
  return (
    <Dialog name="Hints">
      <h2>Hints</h2>
      <div className="hint-choices">
        <button type="button" disabled={!enough && !paid} onClick={onSmart}>
          <strong>Smart Hint</strong>
          {paid ? <em>Free</em> : price}
          <span>{paid ? 'Shows the last hint again.' : 'Shows the easiest next step, and why.'}</span>
        </button>
        <button type="button" disabled={!enough} onClick={onReveal}>
          <strong>Reveal</strong>
          {price}
          <span>Tap an open cell to see what belongs there.</span>
        </button>
      </div>
      <p>
        {practice ? (
          'Hints are free in the first three levels. A hint does count as a mistake for your stars.'
        ) : enough ? (
          <>
            You have <Tickets count={tickets} />. A hint counts as a mistake for your stars, but costs no heart.
          </>
        ) : (
          `No tickets left. You get one for every ${TICKETS.starsPerTicket} new stars, also in the daily puzzle and Endless.`
        )}
      </p>
      <div className="game-card-buttons">
        <button type="button" className="game-button" onClick={onClose}>
          Cancel
        </button>
      </div>
    </Dialog>
  )
}

interface SmartHintCardProps {
  hint: Hint
  onApply: () => void
  onClose: () => void
  ref: Ref<HTMLElement>
}

/** The reason for the next step, below the board that shows where it is. */
export function SmartHintCard({ hint, onApply, onClose, ref }: SmartHintCardProps) {
  return (
    <section className="game-card hint-card" role="dialog" aria-label="Smart Hint" ref={ref}>
      <h2>{hint.title}</h2>
      <p>{hint.text}</p>
      <div className="game-card-buttons">
        <button type="button" className="game-button" onClick={onClose}>
          Got it
        </button>
        <button type="button" className="game-button main" onClick={onApply}>
          Apply
        </button>
      </div>
    </section>
  )
}
