import { useSyncExternalStore } from 'react'
import type { Tuning } from '../board/touch'
import { DEFAULT_TUNING } from '../data/config'

/** The feel of the controls, adjustable on the phone itself (PLAN step 7) and saved there. */
const KEY = 'bracks-tuning'

/** The sliders of the tuning panel, and the values that are accepted from storage. */
export const LIMITS = {
  doubleTapMs: { min: 150, max: 500, step: 10 },
  step: { min: 0.5, max: 0.8, step: 0.02 },
  turn: { min: 0, max: 0.3, step: 0.02 },
}

function load(): Tuning {
  const tuning: Tuning = { ...DEFAULT_TUNING }
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Tuning> | null
    for (const key of ['doubleTapMs', 'step', 'turn'] as const) {
      const v = saved?.[key]
      if (typeof v === 'number' && v >= LIMITS[key].min && v <= LIMITS[key].max) tuning[key] = v
    }
    if (typeof saved?.back === 'boolean') tuning.back = saved.back
  } catch {
    // Storage blocked or unreadable: use the defaults.
  }
  return tuning
}

let current: Tuning | null = null
const listeners = new Set<() => void>()

export function getTuning(): Tuning {
  current ??= load()
  return current
}

export function setTuning(change: Partial<Tuning>): void {
  current = { ...getTuning(), ...change }
  try {
    localStorage.setItem(KEY, JSON.stringify(current))
  } catch {
    // Still counts until the page closes.
  }
  listeners.forEach((fn) => fn())
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function useTuning(): Tuning {
  return useSyncExternalStore(subscribe, getTuning)
}
