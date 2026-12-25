import { useState } from 'react'
import { dailyLevel, dailyOn, type Daily } from '../data/daily'
import { DIFFICULTIES } from '../data/sizePacks'
import { addDays, dayOf, type Day } from '../engine/calendar'
import { boardFromLevel } from '../engine/setup'
import { shortDate } from './dates'
import { GameScreen, type GameScreenProps } from './GameScreen'
import { FlameIcon } from './icons'
import { cameFrom } from './navigation'
import { useNow } from './now'
import { dailyStreak } from './progress'
import { getSave, recordDaily, saveDaily, spendTickets, ticketCount, useSave } from './save'

const HOME = { href: '/', label: 'Home' }
const CALENDAR = { href: '/daily', label: 'Calendar' }

function Play({ daily }: { daily: Daily }) {
  const { day, kind } = daily
  const level = dailyLevel(daily)
  const save = useSave()
  const today = dayOf(useNow())
  const [start] = useState(() => ({ board: boardFromLevel(level), saved: getSave().daily.games[level.id] }))
  const [keeper] = useState(() => ({
    onSave: (game) => saveDaily(level.id, game),
    onSolved: (result) => recordDaily(day, result),
    onSpend: spendTickets,
  }) satisfies Partial<GameScreenProps>)
  // Back to where the player came from: on Home, the next level is waiting.
  const [first, second] = cameFrom() === CALENDAR.href ? [CALENDAR, HOME] : [HOME, CALENDAR]
  // Not when an old one is played again. After midnight, the one of yesterday can still have been in time.
  const counts = save.daily.solved[day]?.onDay && day >= addDays(today, -1)
  const days = dailyStreak(save, today).now
  return (
    <GameScreen
      level={level}
      {...start}
      {...keeper}
      tickets={ticketCount(save)}
      number={1}
      title={kind.name}
      date={shortDate(day)}
      difficulty={DIFFICULTIES[kind.tier - 1]}
      pack={kind.tier}
      scene={kind.scene}
      backHref={cameFrom() ?? '/'}
      nextHref={first.href}
      nextLabel={first.label}
      levelsHref={second.href}
      levelsLabel={second.label}
      note={
        counts && (
          <p className="stats-streak">
            <FlameIcon /> {days === 1 ? 'A new streak: 1 day' : `${days} days in a row`}
          </p>
        )
      }
    />
  )
}

/** The puzzle of one date (SPEC §6.5): goes on where it was left. */
export function DailyLevelPage({ day }: { day: Day }) {
  const daily = dailyOn(day)
  const today = dayOf(useNow())
  if (!daily || day > today) {
    return (
      <main className="screen notice">
        <p>{daily ? 'This puzzle is not open yet.' : 'There is no puzzle for this date.'}</p>
        <a href="/daily" className="game-button" data-up>
          Daily puzzle
        </a>
      </main>
    )
  }
  return <Play key={day} daily={daily} />
}
