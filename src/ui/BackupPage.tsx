import { useEffect, useState } from 'react'
import { BackupError, makeBackup, readBackup, type Backup } from './backup'
import { Dialog } from './GameCards'
import { cameFrom } from './navigation'
import { replaceSave, totalStars, useSave, type Save } from './save'

const day = (at: Date) => at.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

function contents(save: Save): string {
  const solved = Object.keys(save.levels).length
  const stars = totalStars(save)
  const days = Object.keys(save.daily.solved).length
  return `${solved} level${solved === 1 ? '' : 's'} solved, ${stars} star${stars === 1 ? '' : 's'}${days > 0 ? `, ${days} daily puzzle${days === 1 ? '' : 's'}` : ''}`
}

function MakeBackup() {
  const save = useSave()
  // Made in advance: an iPhone only copies or shares right after the tap.
  const [code, setCode] = useState('')
  const [note, setNote] = useState('')
  useEffect(() => {
    let current = true
    void makeBackup(save).then((made) => current && setCode(made))
    return () => {
      current = false
    }
  }, [save])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setNote('Copied. Now paste it in a note or a message to yourself.')
    } catch {
      setNote('Copying is blocked here. Hold your finger on the code to copy it.')
    }
  }
  return (
    <section>
      <h2>Your backup code</h2>
      <p>All your progress as text: {contents(save)}. Keep it somewhere outside Bracks.</p>
      <textarea className="code" aria-label="Your backup code" readOnly rows={3} value={code} onFocus={(e) => e.target.select()} />
      <div className="game-card-buttons">
        <button type="button" className="game-button" disabled={!code} onClick={() => void copy()}>
          Copy
        </button>
        {'share' in navigator && (
          // Closing the share menu again is fine too.
          <button type="button" className="game-button" disabled={!code} onClick={() => void navigator.share({ text: code }).catch(() => {})}>
            Share
          </button>
        )}
      </div>
      <p role="status">{note}</p>
    </section>
  )
}

function RestoreBackup() {
  const save = useSave()
  const [text, setText] = useState('')
  const [note, setNote] = useState('')
  const [backup, setBackup] = useState<Backup | null>(null)
  const read = async () => {
    setNote('')
    try {
      setBackup(await readBackup(text))
    } catch (e) {
      setNote(e instanceof BackupError ? e.message : 'This code can’t be read.')
    }
  }
  return (
    <section>
      <h2>Restore a backup</h2>
      <p>Paste a backup code from this or another phone.</p>
      <textarea
        className="code"
        aria-label="Backup code to restore"
        placeholder="BRACKS…"
        rows={3}
        value={text}
        autoCapitalize="none"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        onChange={(e) => setText(e.target.value)}
      />
      <button type="button" className="game-button" disabled={!text.trim()} onClick={() => void read()}>
        Restore
      </button>
      <p role="status">{note}</p>
      {backup && (
        <Dialog name="Restore backup">
          <h2>Use this backup?</h2>
          <p>
            From {day(backup.at)}: {contents(backup.save)}.
          </p>
          <p>It replaces what is on this phone now: {contents(save)}.</p>
          <div className="game-card-buttons">
            <button type="button" className="game-button" onClick={() => setBackup(null)}>
              Cancel
            </button>
            <button
              type="button"
              className="game-button main"
              onClick={() => {
                replaceSave(backup.save)
                setBackup(null)
                setText('')
                setNote('Your progress is restored.')
              }}
            >
              Restore
            </button>
          </div>
        </Dialog>
      )}
    </section>
  )
}

/** Progress as a code, for another phone or to keep it safe (SPEC §11). */
export function BackupPage() {
  return (
    <main className="screen settings">
      <header className="screen-top">
        <a href={cameFrom() ?? '/settings'} className="game-back" aria-label="Back" data-up>
          ‹
        </a>
        <h1>Backup</h1>
        <span />
      </header>
      <div className="settings-list">
        <MakeBackup />
        <RestoreBackup />
      </div>
    </main>
  )
}
