import { useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'
import { reducedMotion } from './reducedMotion'

/**
 * Moves between the screens without loading the page again. Links stay normal links (`<a href>`);
 * `followLinks` catches the taps. A link with `data-up` goes back to a screen higher up, and one with
 * `data-zoom` grows into the board of the next screen (SPEC §9.5), in browsers that can do that.
 */
const listeners = new Set<() => void>()
let moved = false

const notify = () => {
  moved = true
  listeners.forEach((fn) => fn())
}

/** False until the first move to another screen: the app has just been opened. */
export const hasNavigated = () => moved

/** The screen this one was opened from; undefined when it was opened directly. */
export function cameFrom(): string | undefined {
  const from = (history.state as { from?: unknown } | null)?.from
  return typeof from === 'string' ? from : undefined
}

/** Shows the new screen, with a short fade or zoom. */
function transition(zoom?: HTMLElement): void {
  if (typeof document.startViewTransition !== 'function' || reducedMotion()) return notify()
  if (zoom) zoom.style.viewTransitionName = 'board'
  document.startViewTransition(() => flushSync(notify))
}

/** `quiet` changes screens without a transition, for a screen that has its own. */
export function navigate(to: string, { replace = false, quiet = false, zoom }: { replace?: boolean; quiet?: boolean; zoom?: HTMLElement } = {}): void {
  if (replace) history.replaceState({ from: cameFrom() }, '', to)
  else history.pushState({ from: location.pathname }, '', to)
  if (quiet) notify()
  else transition(zoom)
}

/** Back to a screen higher up; not one more step in the history if we came from there. */
export function goUp(to: string): void {
  if (cameFrom() === to) history.back()
  else navigate(to, { replace: true })
}

function onPop(e: PopStateEvent): void {
  // Swiping back on an iPhone already moves the screens.
  if (e.hasUAVisualTransition) notify()
  else transition()
}

function onClick(e: MouseEvent): void {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  const link = e.target instanceof Element ? e.target.closest('a') : null
  const to = link?.getAttribute('href')
  // The debug pages still load as separate pages.
  if (!link || !to?.startsWith('/') || to.startsWith('/debug') || location.pathname.startsWith('/debug')) return
  e.preventDefault()
  if ('up' in link.dataset) goUp(to)
  else navigate(to, { zoom: 'zoom' in link.dataset ? link : undefined })
}

export function followLinks(): () => void {
  window.addEventListener('popstate', onPop)
  document.addEventListener('click', onClick)
  return () => {
    window.removeEventListener('popstate', onPop)
    document.removeEventListener('click', onClick)
  }
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export const usePath = (): string => useSyncExternalStore(subscribe, () => location.pathname)
