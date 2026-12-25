import { useSyncExternalStore } from 'react'

/** What Android gives a page that can be installed: asks the player, with the phone's own question. */
interface InstallEvent extends Event {
  prompt: () => Promise<unknown>
}

let offer: InstallEvent | null = null
let installed = false
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((fn) => fn())

// Android sends this once, soon after the page opens.
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  offer = e as InstallEvent
  notify()
})
window.addEventListener('appinstalled', () => {
  offer = null
  installed = true
  notify()
})

/** Opened from the home screen instead of in a browser. */
export const isInstalled = (): boolean =>
  (navigator as { standalone?: boolean }).standalone === true || !!window.matchMedia?.('(display-mode: standalone)').matches

export type InstallWay = 'apple' | 'android' | 'button'

/** How this phone or tablet installs the game; null if it's installed already, or on a computer. */
export function installWay(): InstallWay | null {
  if (installed || isInstalled()) return null
  const { userAgent, maxTouchPoints } = navigator
  // An iPad says that it is a Mac, but a Mac has no touch screen.
  if (/iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1)) return 'apple'
  if (/Android/.test(userAgent)) return offer ? 'button' : 'android'
  return null
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export const useInstallWay = (): InstallWay | null => useSyncExternalStore(subscribe, installWay)

/** Shows Android's own question. It can be asked only once. */
export function askInstall(): void {
  void offer?.prompt().catch(() => {})
  offer = null
  notify()
}
