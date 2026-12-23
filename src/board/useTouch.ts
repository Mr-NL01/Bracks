import { useEffect, useRef } from 'react'
import type { Touch } from './touch'
import { CLUE_STRIP, pinned, type View } from './view'

/** Passes one finger (or the mouse) on the board on to `touch`, in cell units. */
export function useTouch(el: Element | null, view: View, touch: Touch | undefined) {
  const latest = useRef(view)
  useEffect(() => {
    latest.current = view
  }, [view])

  useEffect(() => {
    if (!el || !touch) return
    const down = new Set<number>()
    let active: number | null = null

    const local = (e: PointerEvent) => {
      const box = el.getBoundingClientRect()
      return { x: e.clientX - box.left, y: e.clientY - box.top }
    }
    const cells = (p: { x: number; y: number }) => {
      const { x, y, cell } = latest.current
      return { x: (p.x - x) / cell, y: (p.y - y) / cell }
    }

    const onDown = (e: PointerEvent) => {
      // Buttons on top of the board (Fit) and other mouse buttons are not for the board.
      if (e.target !== el || e.button > 0) return
      down.add(e.pointerId)
      if (down.size > 1) {
        if (active !== null) touch.pinch()
        active = null
        return
      }
      const p = local(e)
      // Zoomed in, the grid also lies hidden under the clue numbers.
      if (p.x < pinned(latest.current.x) + CLUE_STRIP || p.y < pinned(latest.current.y) + CLUE_STRIP) return
      active = e.pointerId
      if (e.pointerType === 'mouse') el.setPointerCapture(e.pointerId)
      touch.down(cells(p), e.timeStamp)
    }
    const onMove = (e: PointerEvent) => {
      if (e.pointerId !== active) return
      // After a slow frame, one event stands for several finger positions. Skipping those would cut corners.
      const missed = e.getCoalescedEvents?.() ?? []
      for (const p of missed.length > 0 ? missed : [e]) touch.move(cells(local(p)), p.timeStamp)
    }
    const onUp = (e: PointerEvent) => {
      down.delete(e.pointerId)
      if (e.pointerId !== active) return
      active = null
      touch.up(e.timeStamp)
    }
    const onCancel = (e: PointerEvent) => {
      down.delete(e.pointerId)
      if (e.pointerId !== active) return
      active = null
      touch.cancel()
    }

    // Without this, the browser sees a quick swipe as scrolling that rolls on, and ignores the next
    // tap on a button for up to a second, such as "Next level" right after the winning swipe.
    const onTouchStart = (e: Event) => {
      if (e.target === el && e.cancelable) e.preventDefault()
    }
    el.addEventListener('touchstart', onTouchStart, { passive: false })

    const listeners: [string, (e: PointerEvent) => void][] = [
      ['pointerdown', onDown],
      ['pointermove', onMove],
      ['pointerup', onUp],
      ['pointercancel', onCancel],
    ]
    for (const [name, fn] of listeners) el.addEventListener(name, fn as EventListener)
    return () => {
      el.removeEventListener('touchstart', onTouchStart)
      for (const [name, fn] of listeners) el.removeEventListener(name, fn as EventListener)
    }
  }, [el, touch])
}
