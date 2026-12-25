import type { CSSProperties } from 'react'
import { PACKS, type Pack } from '../data/levels'
import { resultsOn } from './progress'
import { useSave } from './save'

function Row({ name, href, solved, total }: { name: string; href: string; solved: number; total: number }) {
  return (
    <a href={href} className="pack-row" aria-label={`${name}, ${solved} of ${total} solved`}>
      <strong>{name}</strong>
      <span className="pack-bar" style={{ '--part': solved / total } as CSSProperties} />
      <span className="pack-count">
        {solved} / {total}
      </span>
      <span aria-hidden="true">›</span>
    </a>
  )
}

/** The level menu (SPEC §6.3): the four parts of the Journey, and a pack for every board size. */
export function LevelsPage() {
  const save = useSave()
  const rows = (pack: Pack) => {
    const href = `/levels/${pack.key}`
    if (pack.size) return <Row key={pack.key} name={pack.name} href={href} {...resultsOn(save, pack)} />
    return pack.pages.map((name, page) => <Row key={name} name={name} href={`${href}?page=${page + 1}`} {...resultsOn(save, pack, page)} />)
  }
  return (
    <main className="screen levels">
      <header className="screen-top">
        <a href="/" className="game-back" aria-label="Back" data-up>
          ‹
        </a>
        <h1>Levels</h1>
        <span />
      </header>
      <div className="pack-list">
        {(['Journey', 'Square', 'Tall'] as const).map((group) => (
          <section key={group} data-pack={{ Journey: 1, Square: 2, Tall: 4 }[group]}>
            <h2>
              {group}
              {group === 'Journey' && <small>a bit of everything</small>}
            </h2>
            <div className="pack-rows">{PACKS.filter((p) => p.group === group).map(rows)}</div>
          </section>
        ))}
      </div>
    </main>
  )
}
