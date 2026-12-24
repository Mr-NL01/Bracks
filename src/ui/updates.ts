import { useSyncExternalStore } from 'react'
import { UPDATES } from '../data/config'

/**
 * Keeps the game on the phone, so it works without internet, and notices new versions (SPEC §10).
 * The service worker (`sw.js`, made by the build) stores all files. A new version is stored next to the old
 * one and waits there: the player decides when to switch, or it happens when the app is closed and opened.
 */
let waiting: ServiceWorker | null = null
const listeners = new Set<() => void>()

function found(worker: ServiceWorker | null): void {
  waiting = worker
  listeners.forEach((fn) => fn())
}

/** Starts it all. The very first version is not an update. */
export async function followUpdates(phone: ServiceWorkerContainer | undefined = navigator.serviceWorker): Promise<void> {
  if (!phone) return
  try {
    const registration = await phone.register('/sw.js')
    const follow = (worker: ServiceWorker | null) => {
      const check = () => {
        if (worker?.state === 'installed' && phone.controller) found(worker)
      }
      check()
      worker?.addEventListener('statechange', check)
    }
    follow(registration.waiting)
    follow(registration.installing)
    registration.addEventListener('updatefound', () => follow(registration.installing))
    // An app on the home screen can stay open for days: look again when the player comes back to it.
    let checked = Date.now()
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible' || Date.now() - checked < UPDATES.checkEvery) return
      checked = Date.now()
      registration.update().catch(() => {}) // no internet: next time
    })
  } catch {
    // Not possible here (a private window, say): the game works, but only with internet.
  }
}

/** Switches to the new version: the page loads again. Progress is saved after every move, so nothing is lost. */
export function installUpdate(reload = () => location.reload()): void {
  if (!waiting) return
  let done = false
  const once = () => {
    if (!done) reload()
    done = true
  }
  navigator.serviceWorker.addEventListener('controllerchange', once)
  setTimeout(once, UPDATES.patience)
  waiting.postMessage({ type: 'SKIP_WAITING' })
}

export const useUpdateReady = (): boolean =>
  useSyncExternalStore(
    (fn) => {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    () => waiting !== null,
  )
