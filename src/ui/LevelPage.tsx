import { useCallback, useEffect, useState } from 'react'
import { addressOf, colourOf, idAt, levelAt, pageOf, type Pack, type Place } from '../data/levels'
import { TUTORIAL } from '../data/tutorial'
import { boardFromLevel } from '../engine/setup'
import { GameScreen, type GameScreenProps } from './GameScreen'
import { cameFrom, navigate } from './navigation'
import { isOpen } from './progress'
import { finishTutorial, getSave, openLevel, recordResult, saveGame, skipTutorial, spendTickets, ticketCount, useSave } from './save'

/** One level of the game: goes on where it was left, and keeps every move and result. */
function Play({ place, arriving }: { place: Place; arriving: boolean }) {
  const { pack, number } = place
  const level = levelAt(place)
  const { id } = level
  const page = pageOf(number)
  const [start] = useState(() => ({ board: boardFromLevel(level), saved: getSave().games[id] }))
  const steps = TUTORIAL[id]
  /** New here, or playing the tutorial again: gets help when stuck, until the level is solved. */
  const [learning, setLearning] = useState(() => steps !== undefined && (!getSave().levels[id] || !getSave().taught.includes(id)))
  const [keeper] = useState(() => ({
    onSave: (game) => saveGame(id, game),
    onSolved: (result) => {
      setLearning(false)
      return recordResult(id, result)
    },
    // Free in the first levels, so nobody starts level 4 without tickets.
    onSpend: (price) => id in TUTORIAL || spendTickets(price),
    onTutorialEnd: () => finishTutorial([id]),
    onTutorialSkip: skipTutorial,
  }) satisfies Partial<GameScreenProps>)
  const save = useSave()
  useEffect(() => openLevel(id), [id])
  const nextHref = number < pack.ids.length ? addressOf({ pack, number: number + 1 }) : undefined
  // "Next level" goes on in place, so the levels can slide past.
  const next = useCallback(() => navigate(nextHref!, { replace: true, quiet: true }), [nextHref])
  return (
    <GameScreen
      level={level}
      {...start}
      {...keeper}
      tickets={ticketCount(save)}
      practice={steps !== undefined}
      coached={learning && !save.skipped}
      tutorial={save.taught.includes(id) ? undefined : steps}
      number={number}
      difficulty={pack.size && pack.pages[page]}
      pack={colourOf(pack, page)}
      scene={page + 1}
      arriving={arriving}
      backHref={cameFrom() ?? '/'}
      levelsHref={`/levels/${pack.key}`}
      nextHref={nextHref}
      onNext={next}
    />
  )
}

export function LevelPage({ pack, number }: { pack: Pack; number: number }) {
  const place = { pack, number }
  const id = idAt(place)
  const [first] = useState(id)
  if (!isOpen(getSave(), place)) {
    return (
      <main className="screen notice">
        <p>{id ? `Level ${number} is still locked.` : 'This level does not exist.'}</p>
        <a href="/levels" className="game-button" data-up>
          Levels
        </a>
      </main>
    )
  }
  return <Play key={id} place={place} arriving={id !== first} />
}
