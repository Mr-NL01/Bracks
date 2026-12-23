import { useCallback, useEffect, useRef, useState } from 'react'
import { fitView, clampView, isZoomed, pinchView, type Grid, type Point, type Size, type View } from './view'

/** Trackpad pinch and scroll on a computer: how much one wheel step zooms. */
const WHEEL_ZOOM = 0.01

const middle = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
const distance = (a: Point, b: Point) => Math.max(1, Math.hypot(a.x - b.x, a.y - b.y))

/**
 * Two-finger zoom and pan (SPEC §6.2). One finger does nothing here: that is for
 * placing track and X (useTouch). Listens on the element itself, because Safari only
 * lets us stop its own page zoom from there.
 */
export function usePinch(el: Element | null, grid: Grid, size: Size) {
  const { w, h } = grid
  const { width, height } = size
  // Null = show the whole board, whatever the screen size becomes.
  const [zoomed, setZoomed] = useState<View | null>(null)
  const latest = useRef<View | null>(null)
  const show = useCallback((view: View | null) => {
    latest.current = view
    setZoomed(view)
  }, [])

  useEffect(() => {
    if (!el) return
    const g = { w, h }
    const s = { width, height }
    const fingers = new Map<number, Point>()
    let start: { view: View; mid: Point; dist: number } | null = null

    const local = (e: { clientX: number; clientY: number }): Point => {
      const box = el.getBoundingClientRect()
      return { x: e.clientX - box.left, y: e.clientY - box.top }
    }
    const onScreen = () => (latest.current ? clampView(latest.current, g, s) : fitView(g, s))
    const change = (view: View) => show(isZoomed(view, g, s) ? view : null)
    /** The two fingers on the board, if there are exactly two. */
    const pair = () => {
      const [a, b] = [...fingers.values()]
      return a && b && fingers.size === 2 ? { mid: middle(a, b), dist: distance(a, b) } : null
    }
    const begin = () => {
      const now = pair()
      start = now && { ...now, view: onScreen() }
    }

    const down = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') return
      fingers.set(e.pointerId, local(e))
      begin()
    }
    const move = (e: PointerEvent) => {
      if (!fingers.has(e.pointerId)) return
      fingers.set(e.pointerId, local(e))
      const now = pair()
      if (now && start) change(pinchView(start.view, now.dist / start.dist, start.mid, now.mid, g, s))
    }
    const up = (e: PointerEvent) => {
      if (fingers.delete(e.pointerId)) begin()
    }
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      const at = local(e)
      // A trackpad pinch arrives as a wheel event with ctrlKey set.
      if (e.ctrlKey) change(pinchView(onScreen(), Math.exp(-e.deltaY * WHEEL_ZOOM), at, at, g, s))
      else change(pinchView(onScreen(), 1, at, { x: at.x - e.deltaX, y: at.y - e.deltaY }, g, s))
    }
    const stop = (e: Event) => e.preventDefault()

    const listeners: [string, (e: never) => void][] = [
      ['pointerdown', down],
      ['pointermove', move],
      ['pointerup', up],
      ['pointercancel', up],
      ['wheel', wheel],
      ['gesturestart', stop], // Safari's own pinch zoom
    ]
    for (const [name, fn] of listeners) el.addEventListener(name, fn as EventListener, { passive: false })
    return () => {
      for (const [name, fn] of listeners) el.removeEventListener(name, fn as EventListener)
    }
  }, [el, w, h, width, height, show])

  const fit = useCallback(() => show(null), [show])
  const view = zoomed ? clampView(zoomed, grid, size) : fitView(grid, size)
  return { view, zoomed: zoomed !== null && isZoomed(view, grid, size), fit }
}
