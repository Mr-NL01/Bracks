import { generateLevel, type GenerateKnobs, type GenerateResult } from '../generator/generate'

export interface GenerateRequest {
  w: number
  h: number
  seed: number
  knobs: Partial<GenerateKnobs>
}

type Pending = { resolve: (r: GenerateResult | null) => void; reject: (e: Error) => void }

let worker: Worker | null = null
let nextId = 1
const pending = new Map<number, Pending>()

function getWorker(): Worker | null {
  if (typeof Worker === 'undefined') return null
  if (!worker) {
    worker = new Worker(new URL('./generator.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (ev: MessageEvent<{ id: number; result?: GenerateResult | null; error?: string }>) => {
      const p = pending.get(ev.data.id)
      if (!p) return
      pending.delete(ev.data.id)
      if (ev.data.error) p.reject(new Error(ev.data.error))
      else p.resolve(ev.data.result ?? null)
    }
  }
  return worker
}

/** Generates a level off the main thread (in a Web Worker), so the page stays responsive. */
export function requestLevel(req: GenerateRequest): Promise<GenerateResult | null> {
  const w = getWorker()
  if (!w) return Promise.resolve(generateLevel(req.w, req.h, req.seed, req.knobs))
  const id = nextId++
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject })
    w.postMessage({ id, ...req })
  })
}
