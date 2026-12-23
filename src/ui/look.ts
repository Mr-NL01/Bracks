import { useSyncExternalStore } from 'react'
import type { Look } from '../board/look'

/** Which style is shown; saved on this device. Goes away once a style is chosen (PLAN step 9). */
const KEY = 'bracks-look'
const DEFAULT: Look = 'wood'
const listeners = new Set<() => void>()

/** The background of each style, for the phone's status bar: the same as --bg in theme.css. */
const BACKGROUND: Record<Look, { light: string; dark: string }> = {
  wood: { light: '#f4f1ec', dark: '#121a2e' },
  modern: { light: '#f5f6f8', dark: '#0f1218' },
}

export function colourStatusBar(look = getLook()): void {
  for (const scheme of ['light', 'dark'] as const) {
    document.querySelector(`meta[name="theme-color"][media*="${scheme}"]`)?.setAttribute('content', BACKGROUND[look][scheme])
  }
}

/** index.html already sets it before the first paint. */
export function getLook(): Look {
  return document.documentElement.dataset.look === 'modern' ? 'modern' : DEFAULT
}

export function setLook(look: Look): void {
  document.documentElement.dataset.look = look
  colourStatusBar(look)
  try {
    localStorage.setItem(KEY, look)
  } catch {
    // Still counts until the page closes.
  }
  listeners.forEach((fn) => fn())
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function useLook(): Look {
  return useSyncExternalStore(subscribe, getLook)
}
