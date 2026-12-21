/// <reference lib="webworker" />
import { generateLevel } from '../generator/generate'
import type { GenerateRequest } from './generatorClient'

self.onmessage = (ev: MessageEvent<GenerateRequest & { id: number }>) => {
  const { id, w, h, seed, knobs } = ev.data
  try {
    const result = generateLevel(w, h, seed, knobs)
    self.postMessage({ id, result })
  } catch (e) {
    self.postMessage({ id, error: e instanceof Error ? e.message : String(e) })
  }
}
