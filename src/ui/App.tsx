import { useEffect, useLayoutEffect } from 'react'
import { JOURNEY, PACKS } from '../data/levels'
import { followAppearance } from './appearance'
import { BackupPage } from './BackupPage'
import { BoardListPage, BoardPage } from './BoardPages'
import { PROGRESS } from './boardSamples'
import { DailyLevelPage } from './DailyLevelPage'
import { DailyPage } from './DailyPage'
import { DebugPage } from './DebugPage'
import { EndlessAdvancedPage } from './EndlessAdvancedPage'
import { EndlessPage } from './EndlessPage'
import { GeneratorPage } from './GeneratorPage'
import { HomePage } from './HomePage'
import { LabPage } from './LabPage'
import { LevelPage } from './LevelPage'
import { LevelsPage } from './LevelsPage'
import { followLinks, usePath } from './navigation'
import { PackPage } from './PackPage'
import { SettingsPage } from './SettingsPage'
import { TurnPhone } from './TurnPhone'
import { YourStatsPage } from './YourStatsPage'

function Screen({ route }: { route: string }) {
  if (route === '/levels') return <LevelsPage />
  if (route === '/settings') return <SettingsPage />
  if (route === '/settings/backup') return <BackupPage />
  if (route === '/endless' || route === '/endless/play') return <EndlessPage playing={route === '/endless/play'} />
  if (route === '/endless/advanced') return <EndlessAdvancedPage />
  if (route === '/stats') return <YourStatsPage />
  if (route === '/daily') return <DailyPage />
  const [, day] = /^\/daily\/(\d{4}-\d\d-\d\d)$/.exec(route) ?? []
  if (day) return <DailyLevelPage day={day} />
  // "/levels/10x12" is a pack, "/level/10x12/37" a level in it, and "/level/37" one of the Journey.
  const [, place, key, number] = /^\/(levels?)\/(?:([a-z]+|\d+x\d+)\/?)?(\d+)?$/.exec(route) ?? []
  const pack = key ? PACKS.find((p) => p.key === key) : JOURNEY
  if (place === 'levels' && pack && !number) return <PackPage key={pack.key} pack={pack} />
  if (place === 'level' && pack && number) return <LevelPage key={pack.key} pack={pack} number={Number(number)} />
  if (route === '/debug') return <DebugPage />
  if (route === '/debug/generator') return <GeneratorPage />
  if (route === '/debug/lab') return <LabPage />
  const [, first, second] = /^\/debug\/board(?:\/([a-z0-9]+))?(?:\/([a-z]+))?$/.exec(route) ?? []
  if (route.startsWith('/debug/board')) {
    const progress = PROGRESS.find((p) => p === (second ?? first))
    if (first && /^\d+$/.test(first)) return <BoardPage number={Number(first)} progress={progress ?? 'start'} />
    return <BoardListPage initial={progress} />
  }
  return <HomePage />
}

/** Shows the screen that belongs to the address; `path` is for tests. */
export function App({ path }: { path?: string }) {
  const here = usePath()
  // Before the first paint, so nothing flashes or moves that shouldn't.
  useLayoutEffect(followAppearance, [])
  useEffect(followLinks, [])
  return (
    <>
      <Screen route={(path ?? here).replace(/\/+$/, '')} />
      <TurnPhone />
    </>
  )
}
