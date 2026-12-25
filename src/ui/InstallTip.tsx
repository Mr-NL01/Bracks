import { CloseIcon, ShareIcon } from './icons'
import { askInstall, useInstallWay, type InstallWay } from './install'
import { changeSettings, useSave } from './save'

function Steps({ way, settingsHere }: { way: InstallWay; settingsHere: boolean }) {
  const started = Object.keys(useSave().levels).length > 0
  if (way === 'button') return <p>It opens like an app, and also works without internet.</p>
  if (way === 'android') return <p>Open the menu of your browser and tap “Add to Home screen”. It also works without internet.</p>
  return (
    <>
      <p>
        Tap Share <ShareIcon /> in your browser (it can be under •••), then “Add to Home Screen”.
      </p>
      {/* On an iPhone, the installed game has its own storage. */}
      <p>{started ? `Take your progress along with a backup code, ${settingsHere ? 'below' : 'in Settings'}.` : 'Play from there: progress in the browser stays in the browser.'}</p>
    </>
  )
}

/** How to put the game on the home screen. On Home until it is closed; it stays in Settings. */
export function InstallTip({ closable = false }: { closable?: boolean }) {
  const way = useInstallWay()
  const { tipClosed } = useSave().settings
  if (!way || (closable && tipClosed)) return null
  return (
    <section className="install-tip" aria-label="Install Bracks">
      <h2>{closable ? 'Install Bracks first' : 'Install Bracks'}</h2>
      <Steps way={way} settingsHere={!closable} />
      {way === 'button' && (
        <button type="button" className="game-button" onClick={askInstall}>
          Install
        </button>
      )}
      {closable && (
        <button type="button" className="icon-button" aria-label="Close this tip" onClick={() => changeSettings({ tipClosed: true })}>
          <CloseIcon />
        </button>
      )}
    </section>
  )
}
