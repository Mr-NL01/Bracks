import { BoardListPage, BoardPage } from './BoardPages'
import { PROGRESS } from './boardSamples'
import { DebugPage } from './DebugPage'
import { GeneratorPage } from './GeneratorPage'
import { LabPage } from './LabPage'
import { buildDate, buildLabel } from './buildInfo'
import { useSystemTheme } from './useSystemTheme'

function Placeholder() {
  const theme = useSystemTheme()
  return (
    <main className="placeholder">
      <h1>Bracks</h1>
      <svg className="rails" viewBox="0 0 200 40" aria-hidden="true">
        {Array.from({ length: 9 }, (_, i) => (
          <rect key={i} x={8 + i * 22} y={6} width={10} height={28} rx={2} fill="var(--sleeper)" />
        ))}
        <rect x={0} y={11} width={200} height={5} rx={2.5} fill="var(--rail)" />
        <rect x={0} y={24} width={200} height={5} rx={2.5} fill="var(--rail)" />
      </svg>
      <div className="build">
        <div>Build {buildLabel(__BUILD_INFO__)}</div>
        <div>{buildDate(__BUILD_INFO__)}</div>
      </div>
      <div className="theme-badge">System appearance: {theme}</div>
      <a className="debug-link" href="/debug">
        Debug
      </a>
    </main>
  )
}

/** Tiny path-based routing until the real screens arrive (step 12). */
export function App({ path = window.location.pathname }: { path?: string }) {
  const route = path.replace(/\/+$/, '')
  if (route === '/debug') return <DebugPage />
  if (route === '/debug/generator') return <GeneratorPage />
  if (route === '/debug/lab') return <LabPage />
  const [, first, second] = /^\/debug\/board(?:\/([a-z0-9]+))?(?:\/([a-z]+))?$/.exec(route) ?? []
  if (route.startsWith('/debug/board')) {
    const progress = PROGRESS.find((p) => p === (second ?? first))
    if (first && /^\d+$/.test(first)) return <BoardPage number={Number(first)} progress={progress ?? 'start'} />
    return <BoardListPage initial={progress} />
  }
  return <Placeholder />
}
