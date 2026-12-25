import { useState, type CSSProperties } from 'react'
import { INTRO } from '../data/config'
import { dailyOn } from '../data/daily'
import { addressOf, colourOf, idAt, LEVEL_COUNT, pageOf, sizeAt } from '../data/levels'
import { dayOf } from '../engine/calendar'
import { formatTime } from '../engine/clock'
import { DailyCard } from './DailyCard'
import { CogIcon, StarIcon, Tickets } from './icons'
import { InstallTip } from './InstallTip'
import { hasNavigated } from './navigation'
import { useNow } from './now'
import { continuePlace, knowsTheGame } from './progress'
import { ticketCount, totalStars, useSave } from './save'
import { UpdateNotice } from './UpdateNotice'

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
  const place = continuePlace(save)
  const page = place && pageOf(place.number)
  const game = place && save.games[idAt(place)!]
  const results = Object.values(save.levels)
  const stars = totalStars(save)
  const fresh = results.length === 0 && !game
  const today = dayOf(useNow())
  /** Who is still learning starts with level 1; the daily puzzle is then a button like the others. */
  const daily = knowsTheGame(save) && dailyOn(today) !== undefined
  /** The daily puzzle comes first: its button is the big one, and no other button says "Play". */
  const dailyFirst = daily && !save.daily.solved[today]
  const verb = game ? 'Continue' : !fresh ? 'Next level' : dailyFirst ? 'Start' : 'Play'
  return (
    <main
      className={intro ? 'screen home intro' : 'screen home'}
      data-pack={place ? colourOf(place.pack, page!) : 1}
      style={{ '--ms-logo': `${INTRO.logo}ms`, '--ms-rest': `${INTRO.rest}ms` } as CSSProperties}
    >
      <header className="screen-top">
        <span className="earnings">
          <span className="star-count" role="img" aria-label={`${stars} star${stars === 1 ? '' : 's'}`}>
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
      <InstallTip closable short={daily} />
      {daily && <DailyCard />}
      <nav className={place || dailyFirst ? 'home-buttons' : 'home-buttons all'}>
        {place ? (
          <a href={addressOf(place)} className={dailyFirst ? 'game-button wide next-up' : 'big-button wide'} data-zoom>
            <strong>{verb}</strong>
            <span>
              Level {place.number} · {sizeAt(place).join('×')}
              {place.pack.size && ` · ${place.pack.pages[page!]}`}
              {game && ` · ${formatTime(game.elapsed)}`}
            </span>
          </a>
        ) : (
          <p className="all-solved wide">All {LEVEL_COUNT.toLocaleString('en')} levels solved!</p>
        )}
        <a href="/levels" className={place || dailyFirst ? 'game-button' : 'big-button'}>
          Levels
        </a>
        <a href="/endless" className="game-button">
          Endless
        </a>
        {!daily && (
          <a href="/daily" className="game-button">
            Daily puzzle
          </a>
        )}
        <a href="/stats" className={daily ? 'game-button wide' : 'game-button'}>
          Your stats
        </a>
      </nav>
    </main>
  )
}
