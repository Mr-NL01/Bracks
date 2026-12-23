import { useEffect, useState } from 'react'
import { COMBO_WORDS, HEARTS } from '../data/config'
import { formatTime } from '../engine/clock'
import type { Game, GameView } from '../engine/game'

/** Play time, updated a few times per second so it never skips a second. */
export function Timer({ game }: { game: Game }) {
  const [time, setTime] = useState(() => formatTime(game.elapsed()))
  useEffect(() => {
    const update = () => setTime(formatTime(game.elapsed()))
    const interval = setInterval(update, 200)
    const unsubscribe = game.subscribe(update)
    return () => {
      clearInterval(interval)
      unsubscribe()
    }
  }, [game])
  return (
    <span className="game-timer" role="timer" aria-label="Time">
      {time}
    </span>
  )
}

const HEART = 'M12 20.5 C5 15 2.5 11.8 2.5 8.2 A5 5 0 0 1 12 6 A5 5 0 0 1 21.5 8.2 C21.5 11.8 19 15 12 20.5 Z'
/** The two halves of a broken heart, with a jagged crack in between. */
const LEFT = 'M12 20.5 C5 15 2.5 11.8 2.5 8.2 A5 5 0 0 1 12 6 L10 10 L13.5 13 L10.5 16.5 Z'
const RIGHT = 'M12 20.5 L10.5 16.5 L13.5 13 L10 10 L12 6 A5 5 0 0 1 21.5 8.2 C21.5 11.8 19 15 12 20.5 Z'

/** `breaking` is the heart that was lost last: it swells, cracks and falls apart. */
function Heart({ full, breaking }: { full: boolean; breaking: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={full ? 'heart' : 'heart lost'} aria-hidden="true">
      <path d={HEART} />
      {breaking && (
        <>
          <path className="heart-half left" d={LEFT} />
          <path className="heart-half right" d={RIGHT} />
        </>
      )}
    </svg>
  )
}

/** Hearts, progress and score, with the combo word below. Plain for now; step 10 animates it. */
export function StatusBar({ view }: { view: GameView }) {
  const { hearts, progress, score, missed, onlyConnect } = view
  const percent = Math.floor(progress * 100)
  const word = COMBO_WORDS[score.combo - 2]
  return (
    <div className="game-status">
      <div className="game-status-row">
        <span className="hearts" role="img" aria-label={`${hearts} of ${HEARTS} hearts`}>
          {Array.from({ length: HEARTS }, (_, i) => (
            <Heart key={i} full={i < hearts} breaking={missed !== null && i === hearts} />
          ))}
        </span>
        <span className="progress" role="progressbar" aria-label="Progress" aria-valuenow={percent}>
          <span style={{ width: `${progress * 100}%` }} />
        </span>
        <span className="score" aria-label="Score">
          {score.points}
        </span>
      </div>
      {/* Always there, so screen readers announce the text when it appears. */}
      <div className="connect-hint" role="status">
        {onlyConnect && <span>All track cells found! Now connect them.</span>}
      </div>
      {word && !onlyConnect && (
        // A new key for every change restarts the fade.
        <div className="combo" key={`${score.combo}/${score.points}`}>
          {word} ×{score.combo}
        </div>
      )}
    </div>
  )
}
