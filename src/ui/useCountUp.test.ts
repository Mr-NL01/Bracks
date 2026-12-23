import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useCountUp } from './useCountUp'

beforeEach(() => vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] }))
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})
const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms))

describe('counting up', () => {
  it('passes numbers in between and ends exactly on the new one', () => {
    const { result, rerender } = renderHook(({ n }) => useCountUp(n, 500), { initialProps: { n: 0 } })
    rerender({ n: 100 })
    pass(150)
    expect(result.current).toBeGreaterThan(0)
    expect(result.current).toBeLessThan(100)
    rerender({ n: 200 })
    pass(600)
    expect(result.current).toBe(200)
  })

  it('jumps back when a level starts over', () => {
    const { result, rerender } = renderHook(({ n }) => useCountUp(n, 500), { initialProps: { n: 100 } })
    rerender({ n: 0 })
    pass(20)
    expect(result.current).toBe(0)
  })

  it('jumps with reduced motion', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    const { result, rerender } = renderHook(({ n }) => useCountUp(n, 500), { initialProps: { n: 0 } })
    rerender({ n: 100 })
    pass(20)
    expect(result.current).toBe(100)
  })
})
