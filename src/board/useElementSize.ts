import { useCallback, useEffect, useState } from 'react'
import type { Size } from './view'

/** The size of an element in CSS pixels, live. Null until it has been measured. */
export function useElementSize(): [(el: Element | null) => void, Element | null, Size | null] {
  const [el, setEl] = useState<Element | null>(null)
  const [size, setSize] = useState<Size | null>(null)
  useEffect(() => {
    if (!el || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setSize({ width: entry.contentRect.width, height: entry.contentRect.height })
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [el])
  return [useCallback((e: Element | null) => setEl(e), []), el, size]
}
