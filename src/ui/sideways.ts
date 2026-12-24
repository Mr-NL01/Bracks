import { useSyncExternalStore } from 'react'

/**
 * A phone on its side. An iPhone app can't lock its direction, so the game asks to turn it back (TurnPhone).
 * Tablets and computers are higher; a phone with its keyboard open is less wide.
 */
const query = () => window.matchMedia?.('(orientation: landscape) and (max-height: 500px) and (min-width: 500px) and (pointer: coarse)')

function subscribe(fn: () => void): () => void {
  const phone = query()
  phone?.addEventListener('change', fn)
  return () => phone?.removeEventListener('change', fn)
}

export const useSideways = (): boolean => useSyncExternalStore(subscribe, () => query()?.matches ?? false)
