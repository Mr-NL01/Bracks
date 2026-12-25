import { useCallback, useEffect, useState } from 'react'
import { ENDLESS } from '../data/config'
import { difficultyOf } from '../data/sizePacks'
import { boardFromLevel } from '../engine/setup'
import { settingsKey } from '../generator/endless'
import { EndlessChoice } from './EndlessChoice'
import { requestEndless } from './endlessClient'
import { GameScreen, type GameScreenProps } from './GameScreen'
import { nextEndless, keepEndless, recordEndless, saveEndless, spendTickets, ticketCount, useSave, type EndlessGame } from './save'

interface Supply {
  /** The next level is made. */
  ready: boolean
  /** These settings gave nothing. */
  failed: boolean
  retry: () => void
}

/** Always has a level ready for the settings of now: made while the player is choosing or playing. */
function useSupply(): Supply {
  const { endless, settings } = useSave()
  const { generator } = settings
  const key = settingsKey(generator)
  const ready = endless.next?.key === key
  const [failedFor, setFailedFor] = useState<string | null>(null)
  const failed = failedFor === key
  useEffect(() => {
    if (ready || failed) return
    const job = new AbortController()
    const timer = setTimeout(() => {
      requestEndless(generator, job.signal)
        .catch(() => null)
        .then((level) => {
          if (job.signal.aborted) return
          if (level) keepEndless(level, key)
          else setFailedFor(key)
        })
    }, ENDLESS.rest)
    return () => {
      clearTimeout(timer)
      job.abort()
    }
  }, [ready, failed, generator, key])
  return { ready, failed, retry: () => setFailedFor(null) }
}

function Play({ now, number, arriving, onNext }: { now: EndlessGame; number: number; arriving: boolean; onNext: () => void }) {
  const { level } = now
  const save = useSave()
  const [start] = useState(() => ({ board: boardFromLevel(level), saved: now.game ?? undefined }))
  const [keeper] = useState(() => ({ onSave: (game) => saveEndless(level.id, game), onSolved: recordEndless, onSpend: spendTickets }) satisfies Partial<GameScreenProps>)
  return (
    <GameScreen
      level={level}
      {...start}
      {...keeper}
      tickets={ticketCount(save)}
      number={number}
      title={`Endless ${number}`}
      difficulty={difficultyOf(level)}
      pack={level.difficulty?.tier}
      arriving={arriving}
      backHref="/endless"
      levelsLabel="Change level"
      choiceHref="/endless"
      nextHref="/endless/play"
      onNext={onNext}
    />
  )
}

/** One new level after another. */
function Levels({ ready, failed, retry }: Supply) {
  const { endless, settings } = useSave()
  /** A level that was finished before, or that no longer fits the choice and was never started. */
  const [old] = useState(() => {
    const { now } = endless
    return now && !now.game && (now.stars > 0 || now.key !== settingsKey(settings.generator)) ? now.level.id : null
  })
  const now = endless.now && endless.now.level.id !== old ? endless.now : null
  const [turn, setTurn] = useState(0)

  useEffect(() => {
    if (!now && ready) nextEndless()
  }, [now, ready])

  const next = useCallback(() => {
    setTurn((t) => t + 1)
    nextEndless()
  }, [])

  if (now) return <Play key={now.level.id} now={now} number={endless.played + (now.stars > 0 ? 0 : 1)} arriving={turn > 0} onNext={next} />
  return (
    <main className="screen making" data-pack={settings.generator.difficulty}>
      <header className="screen-top">
        <a href="/endless" className="game-back" aria-label="Back" data-up>
          ‹
        </a>
        <h1>Endless</h1>
        <span />
      </header>
      {failed ? (
        <div className="making-text" role="status">
          <p>No level found with these settings.</p>
          <a href="/endless/advanced" className="game-button main">
            Change settings
          </a>
          <button type="button" className="game-button" onClick={retry}>
            Try again
          </button>
        </div>
      ) : (
        <div className="making-text" role="status">
          <svg viewBox="0 0 120 40" aria-hidden="true">
            {[0, 1, 2, 3, 4].map((i) => (
              <rect key={i} className="logo-sleeper" x={7 + i * 24} y={5} width={10} height={30} rx={2} style={{ animationDelay: `${i * 140}ms` }} />
            ))}
            <path className="logo-rail" d="M0 13H120M0 27H120" />
          </svg>
          <p>Making a new level</p>
        </div>
      )}
    </main>
  )
}

/** Endless mode (SPEC §6.4): choosing a kind of level, and playing. One screen for both, so a level goes on being made. */
export function EndlessPage({ playing }: { playing: boolean }) {
  const supply = useSupply()
  return playing ? <Levels {...supply} /> : <EndlessChoice />
}
