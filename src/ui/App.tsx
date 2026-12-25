import { useEffect, useLayoutEffect } from 'react'
import { followAppearance } from './appearance'
import { BackupPage } from './BackupPage'
import { BoardListPage, BoardPage } from './BoardPages'
import { PROGRESS } from './boardSamples'
import { DebugPage } from './DebugPage'
import { EndlessPage } from './EndlessPage'
import { GeneratorPage } from './GeneratorPage'
import { GeneratorSettingsPage } from './GeneratorSettingsPage'
import { HomePage } from './HomePage'
import { LabPage } from './LabPage'
import { LevelPage } from './LevelPage'
import { LevelsPage } from './LevelsPage'
import { followLinks, usePath } from './navigation'
import { SettingsPage } from './SettingsPage'
import { TurnPhone } from './TurnPhone'
import { YourStatsPage } from './YourStatsPage'

function Screen({ route }: { route: string }) {
  if (route === '/levels') return <LevelsPage />
  if (route === '/settings') return <SettingsPage />
  if (route === '/settings/generator') return <GeneratorSettingsPage />
  if (route === '/settings/backup') return <BackupPage />
  if (route === '/endless') return <EndlessPage />
  if (route === '/stats') return <YourStatsPage />
  const level = /^\/level\/(\d+)$/.exec(route)
  if (level) return <LevelPage number={Number(level[1])} />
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
