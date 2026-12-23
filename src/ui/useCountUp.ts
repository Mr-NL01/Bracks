import { useEffect, useRef, useState } from 'react'

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

/** Counts from the number on screen up to `target`. Going down, or with reduced motion, it jumps. */
export function useCountUp(target: number, ms: number): number {
  const [shown, setShown] = useState(target)
  const current = useRef(target)
  useEffect(() => {
    const from = current.current
    const show = (v: number) => {
      current.current = v
      setShown(v)
    }
    if (from === target) return
    let start: number | null = null
    const step = (now: number) => {
      start ??= now
      const t = target < from || reducedMotion() ? 1 : Math.min(1, (now - start) / ms)
      show(Math.round(from + (target - from) * (1 - (1 - t) ** 3)))
      if (t < 1) frame = requestAnimationFrame(step)
    }
    let frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [target, ms])
  return shown
}
