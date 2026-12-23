import { useEffect, useRef, useState } from 'react'
import { reducedMotion } from './reducedMotion'

interface CountOptions {
  /** The first number on screen; without it, it starts at the target and only counts later changes. */
  from?: number
  /** Wait this long before counting, in milliseconds. */
  delay?: number
  /** At the same speed all the way, instead of slowing down at the end. */
  linear?: boolean
}

/** Counts from the number on screen up to `target`. Going down, or with reduced motion, it jumps. */
export function useCountUp(target: number, ms: number, { from: first, delay = 0, linear = false }: CountOptions = {}): number {
  const [shown, setShown] = useState(() => (first === undefined || reducedMotion() ? target : first))
  const current = useRef(shown)
  useEffect(() => {
    const from = current.current
    if (from === target) return
    let start: number | null = null
    const step = (now: number) => {
      start ??= now + delay
      const t = target < from || ms <= 0 || reducedMotion() ? 1 : Math.min(1, Math.max(0, now - start) / ms)
      const value = Math.round(from + (target - from) * (linear ? t : 1 - (1 - t) ** 3))
      current.current = value
      setShown(value)
      if (t < 1) frame = requestAnimationFrame(step)
    }
    let frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [target, ms, delay, linear])
  return shown
}
