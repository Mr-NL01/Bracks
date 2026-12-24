import { useState } from 'react'
import { installUpdate, useUpdateReady } from './updates'

/** A quiet line that says there is a new version. Not during a level. */
export function UpdateNotice() {
  const ready = useUpdateReady()
  const [busy, setBusy] = useState(false)
  if (!ready) return null
  return (
    <div className="update" role="status">
      <span>There is a new version</span>
      <button
        type="button"
        disabled={busy}
        onClick={() => {
          setBusy(true)
          installUpdate()
        }}
      >
        {busy ? 'Updating' : 'Update'}
      </button>
    </div>
  )
}
