import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { App } from './App'

vi.stubGlobal('__BUILD_INFO__', {
  commit: 'a1b2c3d',
  pr: '1',
  context: 'deploy-preview',
  builtAt: '2026-12-21T14:03:00Z',
})

function mockMatchMedia(dark: boolean) {
  const listeners = new Set<() => void>()
  const mql = {
    get matches() {
      return dark
    },
    addEventListener: (_: string, fn: () => void) => listeners.add(fn),
    removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
  }
  vi.stubGlobal('matchMedia', () => mql)
  return {
    set(next: boolean) {
      dark = next
      listeners.forEach((fn) => fn())
    },
  }
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('placeholder page', () => {
  it('shows the name and build info', () => {
    mockMatchMedia(false)
    render(<App path="/" />)
    expect(screen.getByRole('heading', { name: 'Bracks' })).toBeTruthy()
    expect(screen.getByText('Build PR #1 · a1b2c3d')).toBeTruthy()
  })

  it('follows the system appearance live', () => {
    vi.stubGlobal('__BUILD_INFO__', { commit: 'x', pr: null, context: 'local', builtAt: '2026-12-21T00:00:00Z' })
    const media = mockMatchMedia(false)
    render(<App path="/" />)
    expect(screen.getByText('System appearance: light')).toBeTruthy()
    act(() => media.set(true))
    expect(screen.getByText('System appearance: dark')).toBeTruthy()
  })
})
