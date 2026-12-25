import { dailyLevel, dailyOn } from '../data/daily'
import { DIFFICULTIES } from '../data/sizePacks'
import { addDays, dayOf, untilMidnight, weekOf, type Day } from '../engine/calendar'
import { formatTime } from '../engine/clock'
import { dayCount, howLong, WEEKDAYS } from './dates'
import { FlameIcon, SmallStars, TickIcon } from './icons'
import { useNow } from './now'
import { dailyStreak } from './progress'
import { useSave, type Save } from './save'

/** Monday to Sunday: filled when solved on its own date, a ring around today. */
function Week({ save, today }: { save: Save; today: Day }) {
  return (
    <span className="daily-week" aria-hidden="true">
      {weekOf(today).map((day, i) => {
        const result = save.daily.solved[day]
        const state = [result && (result.onDay ? 'on' : 'later'), day === today && 'today', day > today && 'soon'].filter(Boolean).join(' ')
        return (
          <span key={day} className={state}>
            {WEEKDAYS[i]![0]}
            <i>{result && <TickIcon />}</i>
          </span>
        )
      })}
    </span>
  )
}

/** Today's puzzle on Home (SPEC §6.5), with the streak and this week. Without the button once it is solved. */
export function DailyCard() {
  const save = useSave()
  const now = useNow()
  const today = dayOf(now)
  const daily = dailyOn(today)
  if (!daily) return null
  const { kind, w, h } = daily
  const result = save.daily.solved[today]
  const game = save.daily.games[dailyLevel(daily).id]
  const days = dailyStreak(save, today).now
  return (
    <section className="daily-card" data-pack={kind.tier} aria-label="Daily puzzle">
      <a href="/daily" className="daily-about">
        <span className="daily-head">
          <h2>
            Daily puzzle <i aria-hidden="true">›</i>
          </h2>
          {days > 0 && (
            <span className="streak" role="img" aria-label={`Streak: ${dayCount(days)}`}>
              <FlameIcon lit={!!result} /> {dayCount(days)}
            </span>
          )}
        </span>
        <span className="daily-line">
          {result ? (
            <strong role="img" aria-label={`Solved, ${result.stars} of 3 stars`}>
              <SmallStars stars={result.stars} /> Solved!
            </strong>
          ) : (
            <strong>{kind.name}</strong>
          )}
          <small>
            {!result && `${w}×${h} · ${DIFFICULTIES[kind.tier - 1]}`}
            {result && dailyOn(addDays(today, 1)) && `Next one in ${howLong(untilMidnight(now))}`}
          </small>
        </span>
        <Week save={save} today={today} />
      </a>
      {!result && (
        <a href={`/daily/${today}`} className="daily-play" data-zoom>
          <strong>{game ? 'Resume' : 'Play'}</strong>
          {game && <span>{formatTime(game.elapsed)}</span>}
        </a>
      )}
    </section>
  )
}
