/// <reference lib="webworker" />
import { makeEndless, type EndlessSettings } from '../generator/endless'

self.onmessage = ({ data }: MessageEvent<{ settings: EndlessSettings; seed: number }>) => {
  self.postMessage(makeEndless(data.settings, data.seed))
}
