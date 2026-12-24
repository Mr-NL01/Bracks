import { useState, type CSSProperties } from 'react'
import { INTRO } from '../data/config'
import { LEVELS, packOf } from '../data/levels'
import { formatTime } from '../engine/clock'
import { CogIcon, StarIcon, Tickets } from './icons'
import { InstallTip } from './InstallTip'
import { hasNavigated } from './navigation'
import { UpdateNotice } from './UpdateNotice'
import { continueNumber, ticketCount, totalStars, useSave } from './save'

const SLEEPERS = Array.from({ length: 11 }, (_, i) => i)

function Logo() {
  return (
    <div className="logo">
      <h1>Bracks</h1>
      <svg viewBox="0 0 240 40" aria-hidden="true">
        {SLEEPERS.map((i) => (
          <rect key={i} className="logo-sleeper" x={5 + i * 22} y={5} width={10} height={30} rx={2} style={{ '--turn': i } as CSSProperties} />
        ))}
        {[13, 27].map((y) => (
          <path key={y} className="logo-rail" d={`M0 ${y}H240`} pathLength={1} />
        ))}
      </svg>
    </div>
  )
}

/** The first screen (SPEC §8). When the app opens, the logo is drawn first and the rest follows: the splash. */
export function HomePage() {
  const save = useSave()
  const [intro] = useState(() => !hasNavigated())
  const number = continueNumber(save)
  const level = number === null ? undefined : LEVELS[number - 1]
  const game = level && save.games[level.id]
  const results = Object.values(save.levels)
  const stars = totalStars(save)
  const fresh = results.length === 0 && !game
  return (
    <main
      className={intro ? 'screen home intro' : 'screen home'}
      data-pack={packOf(number ?? LEVELS.length)}
      style={{ '--ms-logo': `${INTRO.logo}ms`, '--ms-rest': `${INTRO.rest}ms` } as CSSProperties}
    >
      <header className="screen-top">
        <span className="earnings">
          <span className="star-count" role="img" aria-label={`${stars} of ${LEVELS.length * 3} stars`}>
            <StarIcon /> {stars}
          </span>
          <Tickets count={ticketCount(save)} />
        </span>
        <a href="/settings" className="icon-button" aria-label="Settings">
          <CogIcon />
        </a>
      </header>
      <UpdateNotice />
      <Logo />
      <InstallTip closable />
      <nav className={level ? 'home-buttons' : 'home-buttons all'}>
        {level ? (
          <a href={`/level/${number}`} className="big-button" data-zoom>
            <strong>{fresh ? 'Play' : 'Continue'}</strong>
            <span>
              Level {number} · {level.w}×{level.h}
              {game && ` · ${formatTime(game.elapsed)}`}
            </span>
          </a>
        ) : (
          <p className="all-solved">All {LEVELS.length} levels solved!</p>
        )}
        <a href="/levels" className={level ? 'game-button' : 'big-button'}>
          Levels
        </a>
        <a href="/endless" className="game-button">
          Endless
        </a>
        <a href="/stats" className="game-button">
          Your stats
        </a>
      </nav>
    </main>
  )
}
