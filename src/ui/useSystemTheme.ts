import { useSyncExternalStore } from 'react'

const QUERY = '(prefers-color-scheme: dark)'

function subscribe(onChange: () => void): () => void {
  const mql = window.matchMedia(QUERY)
  mql.addEventListener('change', onChange)
  return () => mql.removeEventListener('change', onChange)
}

function getSnapshot(): 'light' | 'dark' {
  return window.matchMedia(QUERY).matches ? 'dark' : 'light'
}

/** The phone's current system appearance; updates live when it changes. */
export function useSystemTheme(): 'light' | 'dark' {
  return useSyncExternalStore(subscribe, getSnapshot, () => 'light')
}
