import type { CSSProperties, MouseEvent, Ref } from 'react'
import { STATS } from '../data/config'
import { formatTime } from '../engine/clock'
import type { TimeRecord } from './records'
import { useCountUp } from './useCountUp'

const STAR = 'M12 2.6 L14.9 8.6 L21.4 9.5 L16.7 14.1 L17.8 20.7 L12 17.6 L6.2 20.7 L7.3 14.1 L2.6 9.5 L9.1 8.6 Z'

export interface Stats {
  /** Play time in milliseconds. */
  time: number
  stars: number
  mistakes: number
  hints: number
  pieces: number
  bestCombo: number
  score: number
}

/** Counts up from 0; `turn` is its place in the row, so the numbers start one after the other. */
function Num({ value, turn, show = String }: { value: number; turn: number; show?: (v: number) => string }) {
  const shown = useCountUp(value, STATS.count, { from: 0, delay: STATS.wait + turn * STATS.stagger })
  return <>{show(shown)}</>
}

export interface StatsCardProps {
  stats: Stats
  record: TimeRecord
  onReplay: () => void
  levelsHref: string
  nextHref?: string
  onNext: (e: MouseEvent) => void
  ref?: Ref<HTMLElement>
}

/** The end of a level (SPEC §9.4): readable in a few seconds, with one big button to go on. */
export function StatsCard({ stats, record, onReplay, levelsHref, nextHref, onNext, ref }: StatsCardProps) {
  const facts: [string, number, ((v: number) => string)?][] = [
    ['Mistakes', stats.mistakes],
    ['Hints', stats.hints],
    ['Pieces', stats.pieces],
    ['Best combo', stats.bestCombo, (v) => `×${v}`],
  ]
  return (
    <section className="game-card stats" role="dialog" aria-label="Solved" ref={ref}>
      <div className="stars" role="img" aria-label={`${stats.stars} of 3 stars`}>
        {[0, 1, 2].map((i) => (
          <svg key={i} viewBox="0 0 24 24" className="star" style={{ '--turn': i } as CSSProperties}>
            <path d={STAR} />
            {i < stats.stars && <path className="earned" d={STAR} />}
          </svg>
        ))}
      </div>
      <div className="stats-time" aria-label="Time">
        <Num value={stats.time} turn={0} show={formatTime} />
      </div>
      {record.previous !== null && (
        <p className="stats-best">
          {record.isBest ? (
            <strong className="new-best">New best!</strong>
          ) : (
            `Best ${formatTime(Math.min(record.previous, stats.time))}`
          )}
        </p>
      )}
      <dl>
        {facts.map(([name, value, show], i) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>
              <Num value={value} turn={i + 1} show={show} />
            </dd>
          </div>
        ))}
      </dl>
      <p className="stats-score">
        Score{' '}
        <strong>
          <Num value={stats.score} turn={facts.length + 1} />
        </strong>
      </p>
      {nextHref && (
        <a className="game-button main" href={nextHref} onClick={onNext}>
          Next level
        </a>
      )}
      <div className="game-card-buttons">
        <button type="button" className="game-button" onClick={onReplay}>
          Replay
        </button>
        <a className="game-button" href={levelsHref}>
          Levels
        </a>
      </div>
    </section>
  )
}
