import { GameBoard } from '../board/GameBoard'
import type { Board } from '../engine/board'
import type { Level } from '../engine/level'

export interface GameScreenProps {
  level: Level
  board: Board
  number: number
  backHref: string
}

/**
 * The game screen (SPEC §8). The timer starts ticking in step 8. The two empty bars
 * reserve room for hearts and progress (step 8) and for undo and hints (steps 7 and 13),
 * so the board already has its real size.
 */
export function GameScreen({ level, board, number, backHref }: GameScreenProps) {
  return (
    <main className="game">
      <header className="game-top">
        <a href={backHref} className="game-back" aria-label="Back">
          ‹
        </a>
        <h1>Level {number}</h1>
        <span className="game-timer" role="timer" aria-label="Time">
          0:00
        </span>
      </header>
      <div className="game-status" />
      <GameBoard key={level.id} level={level} board={board} />
      <div className="game-actions" />
    </main>
  )
}
