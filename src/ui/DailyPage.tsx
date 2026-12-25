import { useMemo, useState } from 'react'
import { PlainBoard } from '../board/PlainBoard'
import { dailyLevel, dailyOn, FIRST_DAY, LAST_DAY, type Daily } from '../data/daily'
import { DIFFICULTIES } from '../data/sizePacks'
import { addMonths, dayOf, daysOfMonth, monthOf, weekday, type Day } from '../engine/calendar'
import { formatTime } from '../engine/clock'
import { boardFromLevel } from '../engine/setup'
import { longDate, mediumDate, monthName, WEEKDAYS } from './dates'
import { FlameIcon, SmallStars, TickIcon } from './icons'
import { useNow } from './now'
import { dailyStreak } from './progress'
import { useSave, type DailyResult, type Save } from './save'

function Numbers({ save, today }: { save: Save; today: Day }) {
  const { now, best } = dailyStreak(save, today)
  const facts: [string, number][] = [
    ['streak', now],
    ['best streak', best],
    ['solved', Object.keys(save.daily.solved).length],
  ]
  return (
    <dl className="daily-numbers">
      {facts.map(([name, count], i) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>
            {i === 0 && <FlameIcon lit={now > 0 && !!save.daily.solved[today]} />} {count}
          </dd>
        </div>
      ))}
    </dl>
  )
}

/** One date of the month. Later dates are still closed. */
function Tile({ day, today, result, picked, onPick }: { day: Day; today: Day; result?: DailyResult; picked: boolean; onPick: (day: Day) => void }) {
  const daily = dailyOn(day)
  const number = Number(day.slice(8))
  if (!daily || day > today) return <span className="day closed">{number}</span>
  const state = result ? (result.onDay ? 'on' : 'later') : 'open'
  const about = { on: 'solved on the day', later: 'solved later', open: 'not solved yet' }[state]
  return (
    <button
      type="button"
      className={`day ${state}${day === today ? ' today' : ''}`}
      aria-label={`${longDate(day)}, ${daily.kind.name}, ${about}`}
      aria-pressed={picked}
      onClick={() => onPick(day)}
    >
      {number}
      {state === 'on' && <FlameIcon />}
      {state === 'later' && <TickIcon />}
    </button>
  )
}

function noteFor(day: Day, today: Day, streak: number, result?: DailyResult): string {
  if (day > today) return 'This one is not open yet.'
  if (result) return result.onDay ? 'Solved on the day itself.' : 'Solved later: it counts for your stars, not for your streak.'
  if (day < today) return 'You can still earn stars here. It doesn’t change your streak.'
  return streak > 0 ? `Solve it today to make it ${streak + 1} days in a row.` : 'Solve it today to start a streak.'
}

/** The puzzle of the date that was tapped, with the button to play it. */
function Picked({ daily, today, save }: { daily: Daily; today: Day; save: Save }) {
  const { day, kind, w, h } = daily
  const level = dailyLevel(daily)
  const result = save.daily.solved[day]
  const solved = result !== undefined
  const board = useMemo(() => boardFromLevel(level, { solved }), [level, solved])
  const game = save.daily.games[level.id]
  return (
    <>
      <section className="daily-pick" data-pack={kind.tier} aria-label={longDate(day)}>
        <PlainBoard level={level} board={board} />
        <div>
          <small>{mediumDate(day)}</small>
          <h3>{kind.name}</h3>
          <span>
            {w}×{h} · {DIFFICULTIES[kind.tier - 1]}
          </span>
          {result ? (
            <span className="daily-result">
              <SmallStars stars={result.stars} /> {formatTime(result.bestTimeMs)}
            </span>
          ) : (
            <small>{kind.about}</small>
          )}
        </div>
        {day <= today && (
          <a href={`/daily/${day}`} className="daily-play" data-zoom>
            <strong>{game ? 'Resume' : result ? 'Replay' : 'Play'}</strong>
            {game && <span>{formatTime(game.elapsed)}</span>}
          </a>
        )}
      </section>
      <p className="daily-note">{noteFor(day, today, dailyStreak(save, today).now, result)}</p>
    </>
  )
}

/** Coming back from a puzzle: the date that was picked then. */
function remembered(): Day | undefined {
  const day = (history.state as { day?: unknown } | null)?.day
  return typeof day === 'string' && dailyOn(day) ? day : undefined
}

/** All daily puzzles so far on a calendar (SPEC §6.5). */
export function DailyPage() {
  const save = useSave()
  const today = dayOf(useNow())
  const latest = today < FIRST_DAY ? FIRST_DAY : today > LAST_DAY ? LAST_DAY : today
  const [picked, setPicked] = useState(() => remembered() ?? latest)
  const [month, setMonth] = useState(() => monthOf(picked))
  const daily = dailyOn(picked)!
  const pick = (day: Day) => {
    setPicked(day)
    history.replaceState({ ...(history.state as object | null), day }, '')
  }
  const days = daysOfMonth(month)
  return (
    <main className="screen daily" data-pack={daily.kind.tier}>
      <header className="screen-top">
        <a href="/" className="game-back" aria-label="Back" data-up>
          ‹
        </a>
        <h1>Daily puzzle</h1>
        <span />
      </header>
      <div className="daily-list">
        <Numbers save={save} today={today} />
        <nav className="daily-month">
          <button type="button" aria-label="Month before" disabled={month <= monthOf(FIRST_DAY)} onClick={() => setMonth(addMonths(month, -1))}>
            ‹
          </button>
          <h2 aria-live="polite">{monthName(month)}</h2>
          <button type="button" aria-label="Next month" disabled={month >= monthOf(latest)} onClick={() => setMonth(addMonths(month, 1))}>
            ›
          </button>
        </nav>
        <div className="daily-grid">
          {WEEKDAYS.map((name) => (
            <b key={name} aria-hidden="true">
              {name[0]}
            </b>
          ))}
          {/* The first of the month goes below its own day of the week. */}
          {Array.from({ length: weekday(days[0]!) }, (_, i) => (
            <span key={i} />
          ))}
          {days.map((day) => (
            <Tile key={day} day={day} today={today} result={save.daily.solved[day]} picked={day === picked} onPick={pick} />
          ))}
        </div>
        <p className="daily-legend">
          <span>
            <FlameIcon /> solved on the day
          </span>
          <span>
            <TickIcon /> solved later
          </span>
        </p>
        <Picked key={picked} daily={daily} today={today} save={save} />
      </div>
    </main>
  )
}
