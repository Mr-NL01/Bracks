import type { Level } from '../engine/level'
import { makeEndless, type EndlessSettings } from '../generator/endless'

/** Makes a level in the background, so the screen never freezes. `signal` stops it halfway. */
export function requestEndless(settings: EndlessSettings, signal: AbortSignal): Promise<Level | null> {
  const seed = Math.floor(Math.random() * 1e9)
  if (typeof Worker === 'undefined') return Promise.resolve().then(() => makeEndless(settings, seed))
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./endless.worker.ts', import.meta.url), { type: 'module' })
    const stop = () => {
      worker.terminate()
      signal.removeEventListener('abort', stop)
    }
    signal.addEventListener('abort', stop)
    worker.onmessage = (e: MessageEvent<Level | null>) => {
      stop()
      resolve(e.data)
    }
    worker.onerror = () => {
      stop()
      reject(new Error('The level maker stopped'))
    }
    worker.postMessage({ settings, seed })
  })
}
