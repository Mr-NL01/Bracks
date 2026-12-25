import { useSyncExternalStore } from 'react'

const MINUTE = 60_000
const minute = () => Math.floor(Date.now() / MINUTE)

/** Calls back at every new minute, and when the app is opened again: a phone stops all timers in between. */
function subscribe(fn: () => void): () => void {
  let timer: ReturnType<typeof setTimeout>
  const wait = () => {
    timer = setTimeout(() => {
      fn()
      wait()
    }, MINUTE - (Date.now() % MINUTE))
  }
  const onShow = () => {
    if (document.visibilityState !== 'visible') return
    clearTimeout(timer)
    fn()
    wait()
  }
  wait()
  document.addEventListener('visibilitychange', onShow)
  return () => {
    clearTimeout(timer)
    document.removeEventListener('visibilitychange', onShow)
  }
}

/** The time in whole minutes, live: at midnight, there is a new daily puzzle. */
export const useNow = (): Date => new Date(useSyncExternalStore(subscribe, minute) * MINUTE)
