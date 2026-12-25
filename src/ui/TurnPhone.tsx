import { useSideways } from './sideways'

/** Covers every screen while the phone is on its side; the clock of a level stops too (GameScreen). */
export function TurnPhone() {
  if (!useSideways()) return null
  return (
    <div className="turn-phone" role="alert">
      <svg viewBox="0 0 80 80" aria-hidden="true">
        <rect x="24" y="8" width="32" height="64" rx="7" />
        <path d="M36 64H44" />
      </svg>
      <h2>Turn your phone upright</h2>
      <p>Your game waits for you.</p>
    </div>
  )
}
