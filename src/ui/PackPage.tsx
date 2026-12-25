import { useLayoutEffect, useRef, useState } from 'react'
import { addressOf, colourOf, idAt, numbersOn, PAGE_SIZE, pageOf, placeOf, type Pack } from '../data/levels'
import { formatTime } from '../engine/clock'
import { LockIcon, SmallStars, StarIcon } from './icons'
import { isOpen, nextOn, pageToShow, resultsOn } from './progress'
import { getSave, useSave, type Save } from './save'

function Tile({ pack, number, save }: { pack: Pack; number: number; save: Save }) {
  const place = { pack, number }
  const result = save.levels[idAt(place)!]
  if (!isOpen(save, place)) {
    return (
      <span className="tile locked" role="img" aria-label={`Level ${number}, locked`}>
        <strong>{number}</strong>
        <LockIcon />
      </span>
    )
  }
  const about = result ? `${result.stars} of 3 stars, best time ${formatTime(result.bestTimeMs)}` : 'not solved yet'
  const next = number === nextOn(save, pack, pageOf(number))
  return (
    <a href={addressOf(place)} className={next ? 'tile next' : 'tile'} data-zoom aria-label={`Level ${number}, ${about}`}>
      <strong>{number}</strong>
      {result ? (
        <>
          <SmallStars stars={result.stars} />
          <time>{formatTime(result.bestTimeMs)}</time>
        </>
      ) : (
        <span className="tile-play">Play</span>
      )}
    </a>
  )
}

/** Keeps the page in the history, with the level that was opened last at that moment. */
function rememberPage(page: number): void {
  history.replaceState({ ...(history.state as object | null), page, last: getSave().last }, '')
}

/**
 * The page to start on. Coming back from a level: the page of the last level, which can be a later page by now.
 * Coming back without playing: the page it was left on. Otherwise the one that was asked for in the level menu.
 */
function firstPage(pack: Pack): number {
  const save = getSave()
  const { page, last } = (history.state ?? {}) as { page?: unknown; last?: unknown }
  if (typeof page === 'number' && page in pack.pages) {
    const played = save.last !== null && save.last !== last ? placeOf(save.last) : undefined
    return played?.pack === pack ? pageOf(played.number) : page
  }
  const asked = Number(new URLSearchParams(location.search).get('page')) - 1
  return asked in pack.pages ? asked : pageToShow(save, pack)
}

/** The levels of one pack (SPEC §6.3): a page of 5 × 5 tiles per difficulty; swipe or tap to the next one. */
export function PackPage({ pack }: { pack: Pack }) {
  const save = useSave()
  const [first] = useState(() => firstPage(pack))
  const [page, setPage] = useState(first)
  const scroller = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const el = scroller.current
    if (el) el.scrollLeft = first * el.clientWidth
    rememberPage(first)
  }, [first])

  const change = (to: number) => {
    if (to === page || !(to in pack.pages)) return
    setPage(to)
    rememberPage(to)
  }
  const onScroll = () => {
    const { scrollLeft = 0, clientWidth = 0 } = scroller.current ?? {}
    if (clientWidth > 0) change(Math.round(scrollLeft / clientWidth))
  }
  const show = (to: number) => {
    const el = scroller.current
    el?.scrollTo?.({ left: to * el.clientWidth, behavior: 'smooth' })
  }
  const { stars } = resultsOn(save, pack, page)

  return (
    <main className="screen pack" data-pack={colourOf(pack, page)}>
      <header className="screen-top">
        <a href="/levels" className="game-back" aria-label="Back" data-up>
          ‹
        </a>
        <h1>{pack.name}</h1>
        <span className="star-count" role="img" aria-label={`${stars} of ${PAGE_SIZE * 3} stars`}>
          {stars}/{PAGE_SIZE * 3} <StarIcon />
        </span>
      </header>
      <nav className="segmented" aria-label={pack.size ? 'Difficulty' : 'Part of the Journey'}>
        {pack.pages.map((name, p) => (
          <button key={name} type="button" aria-pressed={p === page} onClick={() => show(p)}>
            {name}
          </button>
        ))}
      </nav>
      <div className="level-pages" ref={scroller} onScroll={onScroll}>
        {pack.pages.map((name, p) => (
          <section key={name} className="level-page" data-pack={colourOf(pack, p)} aria-label={name}>
            <div className="tiles">
              {numbersOn(p).map((number) => (
                <Tile key={number} pack={pack} number={number} save={save} />
              ))}
            </div>
          </section>
        ))}
      </div>
    </main>
  )
}
