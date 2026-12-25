import { LEVEL_COUNT } from '../data/levels'
import { formatTime } from '../engine/clock'
import { StarIcon } from './icons'
import { overall, playTime } from './overall'
import { useSave } from './save'
import { SIZES } from './sizes'

const big = (n: number) => n.toLocaleString('en')

/** Everything the player did so far, added up (SPEC §8). */
export function YourStatsPage() {
  const save = useSave()
  const { endless } = save
  const { solved, stars, perfect, sizes } = overall(save)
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
        <h2>Endless</h2>
        <dl className="overall-rows">
          <div>
            <dt>Solved</dt>
            <dd>{endless.played}</dd>
          </div>
          {SIZES.map(([w, h]) => `${w}×${h}`)
            .filter((size) => endless.bestTimeMs[size] !== undefined)
            .map((size) => (
              <div key={size}>
                <dt>Best time {size}</dt>
                <dd>{formatTime(endless.bestTimeMs[size]!)}</dd>
              </div>
            ))}
        </dl>
      </div>
    </main>
  )
}
