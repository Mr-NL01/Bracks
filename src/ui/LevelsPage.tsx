import { useLayoutEffect, useRef, useState } from 'react'
import { LEVELS, PACKS, PACK_SIZE, packOf } from '../data/levels'
import { formatTime } from '../engine/clock'
import { LockIcon, SmallStars, StarIcon } from './icons'
import { continueNumber, isOpen, nextNumber, useSave, type Save } from './save'

function Tile({ number, save }: { number: number; save: Save }) {
  const { id } = LEVELS[number - 1]!
  const result = save.levels[id]
  if (!isOpen(save, number)) {
    return (
      <span className="tile locked" role="img" aria-label={`Level ${number}, locked`}>
        <strong>{number}</strong>
        <LockIcon />
      </span>
    )
  }
  const about = result ? `${result.stars} of 3 stars, best time ${formatTime(result.bestTimeMs)}` : 'not solved yet'
  const next = number === nextNumber(save)
  return (
    <a href={`/level/${number}`} className={next ? 'tile next' : 'tile'} data-zoom aria-label={`Level ${number}, ${about}`}>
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

/** The page this grid was left on, when coming back to it. */
function rememberedPage(): number | undefined {
  const page = (history.state as { page?: unknown } | null)?.page
  return typeof page === 'number' && page in PACKS ? page : undefined
}

/** The level grid (SPEC §6.3): a page of 5 × 5 tiles per pack; swipe to the next one. */
export function LevelsPage() {
  const save = useSave()
  const [page, setPage] = useState(() => rememberedPage() ?? packOf(continueNumber(save) ?? 1) - 1)
  const scroller = useRef<HTMLDivElement>(null)

  const [first] = useState(page)
  useLayoutEffect(() => {
    const el = scroller.current
    if (el) el.scrollLeft = first * el.clientWidth
  }, [first])

  const onScroll = () => {
    const { scrollLeft = 0, clientWidth = 0 } = scroller.current ?? {}
    const at = clientWidth > 0 ? Math.round(scrollLeft / clientWidth) : page
    if (at === page || !(at in PACKS)) return
    setPage(at)
    history.replaceState({ ...(history.state as object | null), page: at }, '')
  }
  const show = (at: number) => {
    const el = scroller.current
    el?.scrollTo?.({ left: at * el.clientWidth, behavior: 'smooth' })
  }

  return (
    <main className="screen levels" data-pack={page + 1}>
      <header className="screen-top">
        <a href="/" className="game-back" aria-label="Back" data-up>
          ‹
        </a>
        <h1>Levels</h1>
        <span />
      </header>
      <div className="level-pages" ref={scroller} onScroll={onScroll}>
        {PACKS.map((name, p) => {
          const numbers = Array.from({ length: PACK_SIZE }, (_, i) => p * PACK_SIZE + i + 1)
          const stars = numbers.reduce((sum, n) => sum + (save.levels[LEVELS[n - 1]!.id]?.stars ?? 0), 0)
          return (
            <section key={name} className="level-page" data-pack={p + 1} aria-label={name}>
              <h2>
                {name}
                <span className="star-count" role="img" aria-label={`${stars} of ${PACK_SIZE * 3} stars`}>
                  {stars}/{PACK_SIZE * 3} <StarIcon />
                </span>
              </h2>
              <div className="tiles">
                {numbers.map((n) => (
                  <Tile key={n} number={n} save={save} />
                ))}
              </div>
            </section>
          )
        })}
      </div>
      <nav className="dots" aria-label="Packs">
        {PACKS.map((name, p) => (
          <button key={name} type="button" aria-label={name} aria-current={p === page} onClick={() => show(p)} />
        ))}
      </nav>
    </main>
  )
}
