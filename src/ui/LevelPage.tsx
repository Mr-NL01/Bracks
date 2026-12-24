import { useCallback, useEffect, useState } from 'react'
import { LEVELS, packOf } from '../data/levels'
import { TUTORIAL } from '../data/tutorial'
import { boardFromLevel } from '../engine/setup'
import { GameScreen, type GameScreenProps } from './GameScreen'
import { cameFrom, navigate } from './navigation'
import { finishTutorial, getSave, isOpen, openLevel, recordResult, saveGame, spendTicket, ticketCount, useSave } from './save'

/** One level of the game: goes on where it was left, and keeps every move and result. */
function Play({ number, arriving }: { number: number; arriving: boolean }) {
  const level = LEVELS[number - 1]!
  const { id } = level
  const [start] = useState(() => ({ board: boardFromLevel(level), saved: getSave().games[id] }))
  const [keeper] = useState(() => ({
    onSave: (game) => saveGame(id, game),
    onSolved: (result) => recordResult(id, result),
    // Free in the first levels, so nobody starts level 4 without tickets.
    onSpend: () => id in TUTORIAL || spendTicket(),
    onTutorialEnd: () => finishTutorial([id]),
    onTutorialSkip: () => finishTutorial(),
  }) satisfies Partial<GameScreenProps>)
  const save = useSave()
  const steps = TUTORIAL[id]
  useEffect(() => openLevel(id), [id])
  // "Next level" goes on in place, so the levels can slide past.
  const next = useCallback(() => navigate(`/level/${number + 1}`, { replace: true, quiet: true }), [number])
  return (
    <GameScreen
      level={level}
      {...start}
      {...keeper}
      tickets={ticketCount(save)}
      practice={steps !== undefined}
      tutorial={save.taught.includes(id) ? undefined : steps}
      number={number}
      pack={packOf(number)}
      arriving={arriving}
      backHref={cameFrom() ?? '/'}
      levelsHref="/levels"
      settingsHref="/settings"
      nextHref={number < LEVELS.length ? `/level/${number + 1}` : undefined}
      onNext={next}
    />
  )
}

export function LevelPage({ number }: { number: number }) {
  const [first] = useState(number)
  if (!isOpen(getSave(), number)) {
    return (
      <main className="screen notice">
        <p>{number >= 1 && number <= LEVELS.length ? `Level ${number} is still locked.` : 'This level does not exist.'}</p>
        <a href="/levels" className="game-button" data-up>
          Levels
        </a>
      </main>
    )
  }
  return <Play key={number} number={number} arriving={number !== first} />
}
