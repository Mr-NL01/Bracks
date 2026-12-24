import { useCallback, useEffect, useState } from 'react'
import { ENDLESS } from '../data/config'
import { boardFromLevel } from '../engine/setup'
import { settingsKey } from '../generator/endless'
import { requestEndless } from './endlessClient'
import { Dialog } from './GameCards'
import { GameScreen, type GameScreenProps } from './GameScreen'
import { nextEndless, keepEndless, recordEndless, saveEndless, spendTickets, ticketCount, useSave, type EndlessGame } from './save'
import { SIZES } from './sizes'

/** Bigger boards have the colour of a later pack. */
const packOfSize = (w: number, h: number) => Math.floor(Math.max(0, SIZES.findIndex((s) => s[0] === w && s[1] === h)) / 2) + 1

/** Always has a level ready for the settings of now: also makes the next one while you play. */
function useSupply(playing: boolean) {
  const { endless, settings } = useSave()
  const { generator } = settings
  const ready = endless.next?.key === settingsKey(generator)
  const [failed, setFailed] = useState(false)
  // Not in the first moments of a level, when everything still moves.
  const [wait] = useState(playing ? ENDLESS.rest : 0)
  useEffect(() => {
    if (ready || failed) return
    const job = new AbortController()
    const timer = setTimeout(() => {
      requestEndless(generator, job.signal)
        .catch(() => null)
        .then((level) => {
          if (job.signal.aborted) return
          if (level) keepEndless(level, settingsKey(generator))
          else setFailed(true)
        })
    }, wait)
    return () => {
      clearTimeout(timer)
      job.abort()
    }
  }, [ready, failed, generator, wait])
  return { ready, failed, retry: () => setFailed(false) }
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
      pack={packOfSize(level.w, level.h)}
      arriving={arriving}
      backHref="/"
      levelsLabel="Home"
      generatorHref="/settings/generator"
      nextHref="/endless"
      onNext={onNext}
    />
  )
}

/** What there is to go on with when the screen opens. */
function resumable(now: EndlessGame | null, key: string): boolean {
  return now !== null && (now.game !== null || (!now.solved && now.key === key))
}

/** Endless mode (SPEC §6.4): one new level after another, made on the phone. */
export function EndlessPage() {
  const { endless, settings } = useSave()
  const key = settingsKey(settings.generator)
  /** A level that was finished before, or that no longer fits the settings. */
  const [old] = useState(() => (resumable(endless.now, key) ? null : (endless.now?.level.id ?? null)))
  const now = endless.now && endless.now.level.id !== old ? endless.now : null
  const [asking, setAsking] = useState(() => now !== null && now.key !== key)
  const [turn, setTurn] = useState(0)
  const { ready, failed, retry } = useSupply(now !== null)

  useEffect(() => {
    if (!now && ready) nextEndless()
  }, [now, ready])

  const next = useCallback(() => {
    setTurn((t) => t + 1)
    nextEndless()
  }, [])

  if (now && !asking) {
    return <Play key={now.level.id} now={now} number={endless.played + (now.solved ? 0 : 1)} arriving={turn > 0} onNext={next} />
  }
  return (
    <main className="screen making">
      <header className="screen-top">
        <a href="/" className="game-back" aria-label="Back" data-up>
          ‹
        </a>
        <h1>Endless</h1>
        <span />
      </header>
      {now ? (
        // The clock of that level only runs once it is on the screen.
        <Dialog name="Unfinished level">
          <h2>Unfinished level</h2>
          <p>
            You have an unfinished {now.level.w}×{now.level.h} level, made with other settings.
          </p>
          <div className="game-card-buttons">
            <button
              type="button"
              className="game-button"
              onClick={() => {
                setAsking(false)
                nextEndless()
              }}
            >
              New level
            </button>
            <button type="button" className="game-button main" onClick={() => setAsking(false)}>
              Go on
            </button>
          </div>
        </Dialog>
      ) : failed ? (
        <div className="making-text" role="status">
          <p>No level found with these settings.</p>
          <a href="/settings/generator" className="game-button main">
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
