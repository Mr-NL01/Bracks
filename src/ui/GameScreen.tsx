import { useCallback, useEffect, useState, useSyncExternalStore, type CSSProperties, type MouseEvent } from 'react'
import { GameBoard } from '../board/GameBoard'
import { createTouch } from '../board/touch'
import { COMBO_MS, MOTION } from '../data/config'
import type { Board } from '../engine/board'
import { createGame } from '../engine/game'
import type { Level } from '../engine/level'
import { routeCells } from '../engine/route'
import { starsFor } from '../engine/stars'
import { OutOfHeartsCard } from './GameCards'
import { StatusBar, Timer } from './GameStatus'
import { recordTime, type TimeRecord } from './records'
import { reducedMotion } from './reducedMotion'
import { StatsCard } from './StatsCard'
import { TuningPanel } from './TuningPanel'
import { getTuning } from './tuning'
import { runTime, useFinish } from './useFinish'

/** The animation times for app.css: `--ms-draw` and so on. */
const MOTION_STYLE = Object.fromEntries(
  Object.entries({ ...MOTION, comboLasts: COMBO_MS }).map(([name, ms]) => [`--ms-${name}`, `${ms}ms`]),
) as CSSProperties

export interface GameScreenProps {
  level: Level
  /** The board to start from. For another level, render a new GameScreen (with a key). */
  board: Board
  number: number
  /** Pack 1 to 4: gives the screen its colour. */
  pack?: number
  backHref: string
  nextHref?: string
  /** Shows the next level in place. Without it, the button is a normal link to `nextHref`. */
  onNext?: () => void
  /** This level came right after another one: it slides in. */
  arriving?: boolean
  /** Name to remember the best time under. */
  saveAs?: string
  /** Shows the button for the tuning panel (debug only). */
  tunable?: boolean
}

/** One game with its touch controls. Keeps the best time every time it is solved. */
function createSession(level: Level, start: Board, saveAs: string) {
  const game = createGame(start, level)
  let record: TimeRecord | null = null
  game.subscribe(() => {
    if (game.view().status !== 'solved') record = null
    else record ??= recordTime(saveAs, game.elapsed())
  })
  return { game, touch: createTouch(game, getTuning), record: () => record, pieces: routeCells(level).length }
}

/** The height between the top of the board and the card at the bottom, live. */
function useRoom() {
  const [room, setRoom] = useState<number | null>(null)
  const card = useCallback((el: HTMLElement | null) => {
    const screen = el?.parentElement
    const board = screen?.querySelector<HTMLElement>('.game-board')
    if (!el || !screen || !board) return
    const measure = () => {
      const height = el.offsetTop - board.offsetTop
      setRoom(height > 0 ? height : null)
    }
    measure()
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    observer?.observe(screen)
    observer?.observe(el)
    return () => {
      observer?.disconnect()
      setRoom(null)
    }
  }, [])
  return [card, room] as const
}

/** The game screen (SPEC §8): one level from the first move to the stats card. */
export function GameScreen(props: GameScreenProps) {
  const { level, board: start, number, pack = 1, backHref, nextHref, onNext, arriving = false, saveAs = level.id, tunable = false } = props
  const [{ game, touch, record, pieces }] = useState(() => createSession(level, start, saveAs))
  const view = useSyncExternalStore(game.subscribe, game.view)
  const [tuning, setTuning] = useState(false)
  const run = runTime(pieces)
  const { phase, skip } = useFinish(view.status, run)
  /** Null until the light starts; 0 if it is skipped before that. */
  const [lit, setLit] = useState<number | null>(null)
  if (phase === 'run' && lit === null) setLit(run)
  if ((phase === 'rest' || phase === 'card') && lit === null) setLit(0)
  if (phase === null && lit !== null) setLit(null)
  const [card, room] = useRoom()
  const [leaving, setLeaving] = useState(false)

  useEffect(() => {
    const update = () => game.setActive(document.visibilityState === 'visible')
    document.addEventListener('visibilitychange', update)
    return () => document.removeEventListener('visibilitychange', update)
  }, [game])

  useEffect(() => {
    if (!leaving || !onNext) return
    const timer = setTimeout(onNext, reducedMotion() ? 0 : MOTION.slide)
    return () => clearTimeout(timer)
  }, [leaving, onNext])

  const skipLight = () => {
    setLit(0)
    skip()
  }
  const next = (e: MouseEvent) => {
    if (!onNext) return
    e.preventDefault()
    setLeaving(true)
  }

  const best = record()
  const classes = ['game', arriving && 'arriving', leaving && 'leaving'].filter(Boolean).join(' ')
  return (
    <main className={classes} data-pack={pack} data-finish={phase ?? undefined} style={MOTION_STYLE}>
      <header className="game-top">
        <a href={backHref} className="game-back" aria-label="Back">
          ‹
        </a>
        <div className="game-title">
          <h1>Level {number}</h1>
          <span>
            {level.w}×{level.h}
          </span>
        </div>
        <Timer game={game} done={phase !== null} />
      </header>
      <StatusBar view={view} light={lit === null ? null : { pieces, ms: lit }} />
      <GameBoard
        level={level}
        board={view.board}
        touch={touch}
        missed={view.missed}
        at={view.at}
        gain={view.gain}
        finished={phase !== null}
        light={lit}
        room={room}
      />
      <div className="game-actions">
        <button type="button" className="game-button" disabled={!view.canUndo} onClick={game.undo}>
          Undo
        </button>
        {tunable && (
          <button type="button" className="game-button" onClick={() => setTuning(true)}>
            Tune
          </button>
        )}
      </div>
      {tuning && <TuningPanel onClose={() => setTuning(false)} />}
      {view.status === 'outOfHearts' && <OutOfHeartsCard game={game} />}
      {phase !== null && phase !== 'card' && (
        <button type="button" className="skip" onClick={skipLight}>
          Tap to skip
        </button>
      )}
      {phase === 'card' && best && (
        <StatsCard
          ref={card}
          stats={{
            time: game.elapsed(),
            stars: starsFor({ mistakes: view.mistakes, hints: 0, keptGoing: view.keptGoing }),
            mistakes: view.mistakes,
            hints: 0, // step 13
            pieces,
            bestCombo: Math.max(1, view.score.best),
            score: view.score.points,
          }}
          record={best}
          onReplay={game.retry}
          levelsHref={backHref}
          nextHref={nextHref}
          onNext={next}
        />
      )}
    </main>
  )
}
