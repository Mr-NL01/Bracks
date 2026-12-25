import { LEVEL_COUNT } from '../data/levels'
import { dayOf } from '../engine/calendar'
import { DIFFICULTIES, SQUARE, TALL } from '../data/sizePacks'
import { formatTime } from '../engine/clock'
import { dayCount } from './dates'
import { StarIcon } from './icons'
import { useNow } from './now'
import { overall, playTime } from './overall'
import { dailyStreak } from './progress'
import { dailyStars, endlessKey, useSave } from './save'

const big = (n: number) => n.toLocaleString('en')
const SIZES = [...SQUARE, ...TALL].sort((a, b) => a[0] * a[1] - b[0] * b[1]).map(([w, h]) => `${w}×${h}`)

/** Everything the player did so far, added up (SPEC §8). */
export function YourStatsPage() {
  const save = useSave()
  const { endless, daily } = save
  const streak = dailyStreak(save, dayOf(useNow()))
  const { solved, stars, perfect, sizes } = overall(save)
  const best = SIZES.map((size) => ({ size, times: DIFFICULTIES.map((_, i) => endless.bestTimeMs[endlessKey(size, i + 1)]) })).filter(({ times }) => times.some(Boolean))
  const { totalTimeMs, hintsUsed, trackLaid, bestCombo } = save.stats
  const facts: [string, string][] = [
    ['With 3 stars', perfect === null ? '–' : `${Math.round(perfect * 100)}%`],
    ['Play time', playTime(totalTimeMs)],
    ['Hints used', String(hintsUsed)],
    ['Best combo', bestCombo > 0 ? `×${bestCombo}` : '–'],
    ['Track laid', trackLaid === 1 ? '1 piece' : `${big(trackLaid)} pieces`],
  ]
  return (
    <main className="screen overall">
      <header className="screen-top">
        <a href="/" className="game-back" aria-label="Back" data-up>
          ‹
        </a>
        <h1>Your stats</h1>
        <span />
      </header>
      <div className="overall-list">
        <dl className="overall-main">
          <div>
            <dt>Levels solved</dt>
            <dd>
              {big(solved)}
              <small>/{big(LEVEL_COUNT)}</small>
            </dd>
          </div>
          <div>
            <dt>Stars</dt>
            <dd>
              <StarIcon /> {big(stars)}
              <small>/{big(LEVEL_COUNT * 3)}</small>
            </dd>
          </div>
        </dl>
        <dl className="overall-rows">
          {facts.map(([name, value]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <h2>Average best time</h2>
        {sizes.length > 0 ? (
          <dl className="overall-rows">
            {sizes.map(({ size, solved: count, averageMs }) => (
              <div key={size}>
                <dt>
                  {size}{' '}
                  <small>
                    {count} level{count === 1 ? '' : 's'}
                  </small>
                </dt>
                <dd>{formatTime(averageMs)}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p>Solve a level to see your time for each board size.</p>
        )}
        <h2>Daily puzzles</h2>
        <dl className="overall-rows">
          <div>
            <dt>Solved</dt>
            <dd>{big(Object.keys(daily.solved).length)}</dd>
          </div>
          <div>
            <dt>Stars</dt>
            <dd>
              <StarIcon /> {big(dailyStars(save))}
            </dd>
          </div>
          <div>
            <dt>Streak</dt>
            <dd>{dayCount(streak.now)}</dd>
          </div>
          <div>
            <dt>Best streak</dt>
            <dd>{dayCount(streak.best)}</dd>
          </div>
        </dl>
        <h2>Endless</h2>
        <dl className="overall-rows">
          <div>
            <dt>Solved</dt>
            <dd>{big(endless.played)}</dd>
          </div>
          <div>
            <dt>Stars</dt>
            <dd>
              <StarIcon /> {big(endless.stars)}
            </dd>
          </div>
        </dl>
        {best.length > 0 && (
          <table className="best-times">
            <caption>Best times</caption>
            <thead>
              <tr>
                <td />
                {DIFFICULTIES.map((name) => (
                  <th key={name} scope="col">
                    {name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {best.map(({ size, times }) => (
                <tr key={size}>
                  <th scope="row">{size}</th>
                  {times.map((time, i) => (
                    <td key={i}>{time === undefined ? '–' : formatTime(time)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </main>
  )
}
