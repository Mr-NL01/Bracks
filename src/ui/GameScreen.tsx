import { useCallback, useEffect, useMemo, useState, useSyncExternalStore, type CSSProperties, type MouseEvent, type ReactNode } from 'react'
import { GameBoard } from '../board/GameBoard'
import { createPicker, createTouch } from '../board/touch'
import { COMBO_MS, MOTION, TICKETS } from '../data/config'
import type { TutorialStep } from '../data/tutorial'
import type { Board } from '../engine/board'
import { createGame, type Game } from '../engine/game'
import type { Level } from '../engine/level'
import type { SavedGame } from '../engine/saved'
import { routeCells } from '../engine/route'
import { starsFor } from '../engine/stars'
import type { Hint } from '../solver/hint'
import { OutOfHeartsCard } from './GameCards'
import { StatusBar, Timer } from './GameStatus'
import { HintMenu, SmartHintCard } from './HintCards'
import { createHints } from './hints'
import { PauseIcon, Tickets } from './icons'
import { Landscape } from './Landscape'
import { PauseMenu } from './PauseMenu'
import { reducedMotion } from './reducedMotion'
import type { Outcome, Solved } from './save'
import { useSideways } from './sideways'
import { StatsCard } from './StatsCard'
import { TutorialPanel } from './TutorialPanel'
import { TuningPanel } from './TuningPanel'
import { getTuning } from './tuning'
import { runTime, useFinish } from './useFinish'
import { useTutorial } from './useTutorial'
import { useCoach } from './useCoach'

/** The animation times for app.css: `--ms-draw` and so on. */
const MOTION_STYLE = Object.fromEntries(
  Object.entries({ ...MOTION, comboLasts: COMBO_MS }).map(([name, ms]) => [`--ms-${name}`, `${ms}ms`]),
) as CSSProperties

/** From this much free height above the board, its messages get two lines, and the landscape gets a sky. */
const ROOMY = 70
/** Below this, there is no place for a landscape. */
const NARROW = 24

export interface GameScreenProps {
  level: Level
  /** The board to start from. For another level, render a new GameScreen (with a key). */
  board: Board
  number: number
  /** Instead of "Level" and the number. */
  title?: string
  /** Daily puzzles only: shown before the size. */
  date?: string
  /** Easy to Expert, shown after the size. */
  difficulty?: string
  /** Colour 1 to 4 of theme.css. */
  pack?: number
  /** Landscape 1 to 4 above the board; without it, the one that belongs to the colour. */
  scene?: number
  backHref: string
  /** Where "Levels" on the stats card goes; without it, back. */
  levelsHref?: string
  levelsLabel?: string
  /** Endless only: where to choose another kind of level, in the pause menu. */
  choiceHref?: string
  nextHref?: string
  /** Instead of "Next level": the button goes back to a screen higher up. */
  nextLabel?: string
  /** Something extra on the stats card. */
  note?: ReactNode
  /** Shows the next level in place. Without it, the button is a normal link to `nextHref`. */
  onNext?: () => void
  /** This level came right after another one: it slides in. */
  arriving?: boolean
  /** A game to go on with. */
  saved?: SavedGame
  /** Gets the game after every move, and when the player leaves; null when there is nothing to keep. */
  onSave?: (game: SavedGame | null) => void
  /** Keeps the result and says how the time compares with the best one. */
  onSolved?: (result: Solved) => Outcome
  /** Tickets for hints and new hearts; without it, there are no hints, and new hearts are free. */
  tickets?: number
  /** Pays this many tickets; false if that is not possible. */
  onSpend?: (price: number) => boolean
  /** Hearts come back when they are gone, and hints cost no tickets. */
  practice?: boolean
  /** After a while without a move, shows by itself what to do. */
  coached?: boolean
  /** What to show before the player goes on alone. */
  tutorial?: TutorialStep[]
  onTutorialEnd?: () => void
  onTutorialSkip?: () => void
  /** Shows the button for the tuning panel (debug only). */
  tunable?: boolean
}

/** One game with its touch controls. Reports every change to `onSave` and every win to `onSolved`. */
function createSession({ level, board, saved, onSave, onSolved, onSpend, practice }: GameScreenProps) {
  const game = createGame(board, level, undefined, saved, { practice })
  let result: { stars: number; record: Outcome } | null = null
  const keep = () => {
    // Halfway a slide there is nothing new to keep; it comes when the finger lifts.
    if (!game.moving) onSave?.(game.save())
  }
  game.subscribe(() => {
    const { status, mistakes, hints, keptGoing, score } = game.view()
    if (status !== 'solved') {
      result = null
    } else if (!result) {
      const stars = starsFor({ mistakes, hints, keptGoing })
      const record = onSolved?.({ stars, time: game.elapsed(), score: score.points, hints, bestCombo: score.best })
      result = { stars, record: record ?? { previous: null, isBest: false, tickets: 0 } }
    }
    keep()
  })
  return {
    game,
    touch: createTouch(game, getTuning),
    hints: createHints(game, level, () => onSpend?.(TICKETS.hint) ?? false),
    result: () => result,
    pieces: routeCells(level).length,
  }
}

/** Getting help: choosing a hint, reading one, or picking a cell to reveal. */
type Help = { kind: 'menu' } | { kind: 'smart'; hint: Hint } | { kind: 'reveal'; refused: boolean }

/** Practice: gives new hearts once the last one has broken. True while there is something to say about it. */
function useRefill(game: Game, empty: boolean): boolean {
  const [refilled, setRefilled] = useState(false)
  useEffect(() => {
    if (!empty) return
    const timer = setTimeout(() => {
      game.refill()
      setRefilled(true)
    }, MOTION.refill)
    return () => clearTimeout(timer)
  }, [game, empty])
  useEffect(() => {
    if (!refilled) return
    const timer = setTimeout(() => setRefilled(false), MOTION.refilled)
    return () => clearTimeout(timer)
  }, [refilled])
  return refilled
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
  const { level, number, title = `Level ${number}`, date, difficulty, levelsLabel, pack = 1, scene = pack, backHref, levelsHref = backHref, choiceHref, nextHref, nextLabel, note, onNext, arriving = false, tickets, tutorial: steps, onTutorialEnd, onTutorialSkip, practice = false, coached = false, tunable = false } = props
  const [{ game, touch, hints, result, pieces }] = useState(() => createSession(props))
  const view = useSyncExternalStore(game.subscribe, game.view)
  const [tuning, setTuning] = useState(false)
  const run = runTime(pieces)
  const { phase, skip } = useFinish(view.status, run)
  /** Null until the light starts; 0 if it is skipped before that. */
  const [lit, setLit] = useState<number | null>(null)
  if (phase === 'run' && lit === null) setLit(run)
  if ((phase === 'rest' || phase === 'card') && lit === null) setLit(0)
  if (phase === null && lit !== null) setLit(null)
  const refilled = useRefill(game, practice && view.status === 'playing' && view.hearts === 0)
  const [card, room] = useRoom()
  const tutorial = useTutorial(steps, game, touch, onTutorialEnd)
  const [help, setHelp] = useState<Help | null>(null)
  const helping = help !== null
  const [hintCard, hintRoom] = useRoom()
  const picker = useMemo(
    () => createPicker(level, (cell) => setHelp(hints.reveal(cell) ? null : { kind: 'reveal', refused: true })),
    [level, hints],
  )
  const [leaving, setLeaving] = useState(false)
  const [paused, setPaused] = useState(false)
  const sideways = useSideways()
  /** Free height between the status bar and the board. */
  const [above, setAbove] = useState(0)
  const tip = useCoach(coached && !tutorial && !helping && !paused && !sideways && view.status === 'playing', level, game, view)

  useEffect(() => {
    const update = () => game.setActive(!paused && !helping && !sideways && document.visibilityState === 'visible')
    update()
    document.addEventListener('visibilitychange', update)
    return () => {
      document.removeEventListener('visibilitychange', update)
      // Leaving the screen: stops the clock, and saves the time.
      game.setActive(false)
    }
  }, [game, paused, helping, sideways])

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

  const smartHint = () => {
    const hint = hints.smart()
    setHelp(hint && { kind: 'smart', hint })
  }
  const restart = () => {
    setPaused(false)
    setHelp(null)
    game.retry()
  }
  const keepGoing = () => {
    if (tickets === undefined || props.onSpend?.(TICKETS.keepGoing)) game.keepGoing()
  }
  const apply = (hint: Hint) => {
    setHelp(null)
    hints.apply(hint)
  }

  const solved = result()
  /** A card at the bottom: the board moves up, over what is above it. */
  const moved = help?.kind === 'smart' || phase === 'card'
  const about = [date, `${level.w}×${level.h}`, difficulty].filter(Boolean).join(' · ')
  const classes = ['game', arriving ? 'arriving' : 'opening', leaving && 'leaving'].filter(Boolean).join(' ')
  return (
    <main className={classes} data-pack={pack} data-finish={phase ?? undefined} style={{ ...MOTION_STYLE, '--above': `${above}px` } as CSSProperties}>
      <Landscape scene={scene} sky={above >= ROOMY} hidden={above < NARROW || moved} />
      <header className="game-top">
        <a href={backHref} className="game-back" aria-label="Back" data-up>
          ‹
        </a>
        <div className="game-title">
          <h1>{title}</h1>
          <span>{about}</span>
        </div>
        <div className="game-top-right">
          <Timer game={game} done={phase !== null} />
          {phase === null && (
            <button type="button" className="icon-button" aria-label="Pause" disabled={view.status !== 'playing'} onClick={() => setPaused(true)}>
              <PauseIcon />
            </button>
          )}
        </div>
      </header>
      <StatusBar view={view} light={lit === null ? null : { pieces, ms: lit }} roomy={above >= ROOMY} tip={tip} quiet={moved} refilled={refilled && view.status === 'playing'} />
      <GameBoard
        level={level}
        board={view.board}
        touch={tutorial ? tutorial.touch : help === null ? touch : help.kind === 'reveal' ? picker : undefined}
        missed={view.missed}
        at={view.at}
        gain={view.gain}
        finished={phase !== null}
        light={lit}
        hint={help?.kind === 'smart' ? help.hint : null}
        guide={tutorial && !tutorial.done ? tutorial.step : null}
        help={tip}
        room={room ?? hintRoom}
        onAbove={setAbove}
      />
      <div className={tutorial ? 'game-actions teaching' : 'game-actions'}>
        {tutorial ? (
          <TutorialPanel tutorial={tutorial} onSkip={onTutorialSkip} />
        ) : help?.kind === 'reveal' ? (
          <>
            <p role="status">{help.refused ? 'Pick an empty cell or a loose end.' : 'Tap the cell to reveal.'}</p>
            <button type="button" className="game-button" onClick={() => setHelp(null)}>
              Cancel
            </button>
          </>
        ) : (
          <>
            <button type="button" className="game-button" disabled={!view.canUndo} onClick={game.undo}>
              Undo
            </button>
            {tickets !== undefined && (
              <button type="button" className="game-button" disabled={view.status !== 'playing'} onClick={() => setHelp({ kind: 'menu' })}>
                Hint <Tickets count={tickets} />
              </button>
            )}
            {tunable && (
              <button type="button" className="game-button" onClick={() => setTuning(true)}>
                Tune
              </button>
            )}
          </>
        )}
      </div>
      {help?.kind === 'menu' && (
        <HintMenu
          tickets={tickets ?? 0}
          paid={hints.paid()}
          practice={practice}
          onSmart={smartHint}
          onReveal={() => setHelp({ kind: 'reveal', refused: false })}
          onClose={() => setHelp(null)}
        />
      )}
      {help?.kind === 'smart' && (
        <SmartHintCard ref={hintCard} hint={help.hint} onApply={() => apply(help.hint)} onClose={() => setHelp(null)} />
      )}
      {tuning && <TuningPanel onClose={() => setTuning(false)} />}
      {paused && (
        <PauseMenu
          title={`${title} · ${about}`}
          // Not during the tutorial, which goes step by step, nor before the first move.
          onRestart={tutorial || !game.save() ? undefined : restart}
          onResume={() => setPaused(false)}
          choiceHref={choiceHref}
        />
      )}
      {view.status === 'outOfHearts' && <OutOfHeartsCard tickets={tickets} onKeepGoing={keepGoing} onRetry={game.retry} />}
      {phase !== null && phase !== 'card' && (
        <button type="button" className="skip" onClick={skipLight}>
          Tap to skip
        </button>
      )}
      {phase === 'card' && solved && (
        <StatsCard
          ref={card}
          stats={{
            time: game.elapsed(),
            stars: solved.stars,
            mistakes: view.mistakes,
            hints: view.hints,
            pieces,
            bestCombo: Math.max(1, view.score.best),
            score: view.score.points,
          }}
          record={solved.record}
          onReplay={game.retry}
          levelsHref={levelsHref}
          levelsLabel={levelsLabel}
          nextHref={nextHref}
          nextLabel={nextLabel}
          onNext={next}
          note={note}
        />
      )}
    </main>
  )
}
