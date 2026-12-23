import { useEffect, useState, useSyncExternalStore, type CSSProperties } from 'react'
import { GameBoard } from '../board/GameBoard'
import { createTouch } from '../board/touch'
import { COMBO_MS, MOTION } from '../data/config'
import type { Board } from '../engine/board'
import { createGame } from '../engine/game'
import type { Level } from '../engine/level'
import { OutOfHeartsCard, SolvedCard } from './GameCards'
import { StatusBar, Timer } from './GameStatus'
import { TuningPanel } from './TuningPanel'
import { getTuning } from './tuning'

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
  /** Shows the button for the tuning panel (debug only). */
  tunable?: boolean
}

/** The game screen (SPEC §8): one level from the first move to solved. */
export function GameScreen({ level, board: start, number, pack = 1, backHref, nextHref, tunable = false }: GameScreenProps) {
  const [{ game, touch }] = useState(() => {
    const game = createGame(start, level)
    return { game, touch: createTouch(game, getTuning) }
  })
  const view = useSyncExternalStore(game.subscribe, game.view)
  const [tuning, setTuning] = useState(false)

  useEffect(() => {
    const update = () => game.setActive(document.visibilityState === 'visible')
    document.addEventListener('visibilitychange', update)
    return () => document.removeEventListener('visibilitychange', update)
  }, [game])

  return (
    <main className="game" data-pack={pack} style={MOTION_STYLE}>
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
        <Timer game={game} />
      </header>
      <StatusBar view={view} />
      <GameBoard level={level} board={view.board} touch={touch} missed={view.missed} at={view.at} gain={view.gain} />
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
      {view.status === 'solved' && <SolvedCard game={game} view={view} nextHref={nextHref} />}
    </main>
  )
}
