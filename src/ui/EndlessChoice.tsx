import { DIFFICULTIES, difficultyOf, SQUARE, TALL } from '../data/sizePacks'
import { formatTime } from '../engine/clock'
import { isAdvanced, settingsKey, type EndlessSettings } from '../generator/endless'
import type { Tier } from '../solver/techniques'
import { Scenery } from './Landscape'
import { changeSettings, nextEndless, useSave } from './save'

const ABOUT = [
  'One step leads to the next.',
  'You also have to watch out for corners and loops.',
  'Some steps need counting along a whole row or column.',
  'Some steps need thinking ahead: “if this were track, then…”',
]

/** A small empty board of this size with its landscape; all boards are drawn to the same scale. */
function Preview({ w, h, scene }: { w: number; h: number; scene: number }) {
  return (
    <div className="preview" aria-hidden="true">
      <Scenery scene={scene} />
      <svg viewBox={`0 0 ${w * 10 + 2} ${h * 10 + 2}`} style={{ height: `${((h * 10 + 2) / 162) * 100}%` }}>
        <rect className="preview-board" width={w * 10 + 2} height={h * 10 + 2} rx={3} />
        {Array.from({ length: w * h }, (_, i) => (
          <rect key={i} className="preview-cell" x={(i % w) * 10 + 1.5} y={Math.floor(i / w) * 10 + 1.5} width={9} height={9} rx={1.5} />
        ))}
      </svg>
    </div>
  )
}

/** Where endless starts (SPEC §6.4): choose a size and a difficulty, or go on with the last level. */
export function EndlessChoice() {
  const { endless, settings } = useSave()
  const { generator } = settings
  const { w, h, difficulty } = generator
  const { now } = endless
  const unfinished = now?.game && now
  const set = (change: Partial<EndlessSettings>) => changeSettings({ generator: { ...generator, ...change } })
  /** Forgets the level of now, unless it is one that fits and was not started yet. */
  const fresh = () => {
    if (!now || now.game || now.stars > 0 || now.key !== settingsKey(generator)) nextEndless()
  }

  const sizes = (name: string, list: [number, number][]) => (
    <div className="sizes" role="group" aria-label={name}>
      {list.map(([sw, sh]) => (
        <button key={`${sw}x${sh}`} type="button" aria-pressed={sw === w && sh === h} onClick={() => set({ w: sw, h: sh })}>
          {sw}×{sh}
        </button>
      ))}
    </div>
  )

  return (
    <main className="screen endless" data-pack={difficulty}>
      <header className="screen-top">
        <a href="/" className="game-back" aria-label="Back" data-up>
          ‹
        </a>
        <h1>Endless</h1>
        <a href="/endless/advanced" className="advanced">
          Advanced{isAdvanced(generator) && <i role="img" aria-label="changed" />}
        </a>
      </header>
      <Preview w={w} h={h} scene={difficulty} />
      <div className="choices">
        {sizes('Square', SQUARE)}
        {sizes('Tall', TALL)}
        <div className="segmented" role="group" aria-label="Difficulty">
          {DIFFICULTIES.map((name, i) => (
            <button key={name} type="button" aria-pressed={i + 1 === difficulty} onClick={() => set({ difficulty: (i + 1) as Tier })}>
              {name}
            </button>
          ))}
        </div>
        <p>{ABOUT[difficulty - 1]}</p>
      </div>
      <nav className="endless-go">
        {unfinished ? (
          <>
            <a href="/endless/play" className="big-button" data-zoom>
              <strong>Continue</strong>
              <span>
                {unfinished.level.w}×{unfinished.level.h} · {difficultyOf(unfinished.level)} · {formatTime(unfinished.game!.elapsed)}
              </span>
            </a>
            <a href="/endless/play" className="game-button" onClick={fresh} data-zoom>
              New level · {w}×{h} · {DIFFICULTIES[difficulty - 1]}
            </a>
          </>
        ) : (
          <a href="/endless/play" className="big-button" onClick={fresh} data-zoom>
            <strong>Play</strong>
            <span>
              {w}×{h} · {DIFFICULTIES[difficulty - 1]}
            </span>
          </a>
        )}
      </nav>
    </main>
  )
}
