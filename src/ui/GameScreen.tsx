import { useState, useSyncExternalStore } from 'react'
import { GameBoard } from '../board/GameBoard'
import { createTouch } from '../board/touch'
import type { Board } from '../engine/board'
import { createGame } from '../engine/game'
import type { Level } from '../engine/level'
import { TuningPanel } from './TuningPanel'
import { getTuning } from './tuning'

export interface GameScreenProps {
  level: Level
  /** The board to start from. For another level, render a new GameScreen (with a key). */
  board: Board
  number: number
  backHref: string
  /** Shows the button for the tuning panel (debug only). */
  tunable?: boolean
}

/**
 * The game screen (SPEC §8). You can play freely; nothing is checked yet and the timer
 * stands still (step 8). The empty bar on top keeps room for hearts and progress.
 */
export function GameScreen({ level, board: start, number, backHref, tunable = false }: GameScreenProps) {
  const [{ game, touch }] = useState(() => {
    const game = createGame(start)
    return { game, touch: createTouch(game, getTuning) }
  })
  const { board, canUndo } = useSyncExternalStore(game.subscribe, game.view)
  const [tuning, setTuning] = useState(false)
  return (
    <main className="game">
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
        <span className="game-timer" role="timer" aria-label="Time">
          0:00
        </span>
      </header>
      <div className="game-status" />
      <GameBoard level={level} board={board} touch={touch} />
      <div className="game-actions">
        <button type="button" className="game-button" disabled={!canUndo} onClick={game.undo}>
          Undo
        </button>
        {tunable && (
          <button type="button" className="game-button" onClick={() => setTuning(true)}>
            Tune
          </button>
        )}
      </div>
      {tuning && <TuningPanel onClose={() => setTuning(false)} />}
    </main>
  )
}
