import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { InstallTip } from './InstallTip'
import { getSave, pretendSolved, reloadSave } from './save'

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 Version/26.0 Mobile/15E148 Safari/604.1'
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/26.0 Safari/605.1.15'
const ANDROID = 'Mozilla/5.0 (Linux; Android 16; K) AppleWebKit/537.36 Chrome/143.0.0.0 Mobile Safari/537.36'

function on(userAgent: string, { touch = 5, installed = false } = {}) {
  vi.stubGlobal('navigator', { userAgent, maxTouchPoints: touch, standalone: installed })
  return render(<InstallTip closable />)
}
const tip = () => screen.queryByRole('region', { name: 'Install Bracks' })

beforeEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  localStorage.clear()
  reloadSave()
})

it('tells iPhones and iPads to install first, until it is closed', () => {
  on(IPHONE)
  expect(tip()!.textContent).toContain('Add to Home Screen')
  expect(tip()!.textContent).toContain('stays in the browser')
  fireEvent.click(screen.getByRole('button', { name: 'Close this tip' }))
  expect(tip()).toBeNull()
  expect(getSave().settings.tipClosed).toBe(true)
  cleanup()
  // In Settings it stays.
  render(<InstallTip />)
  expect(tip()).toBeTruthy()
})

it('knows an iPad from a Mac, and an installed game from a browser', () => {
  on(MAC)
  expect(tip()).toBeTruthy()
  cleanup()
  on(MAC, { touch: 0 })
  expect(tip()).toBeNull()
  cleanup()
  on(IPHONE, { installed: true })
  expect(tip()).toBeNull()
})

it('points to the backup code when there is progress in the browser already', () => {
  pretendSolved(3)
  on(IPHONE)
  expect(tip()!.textContent).toContain('backup code')
})

it('is one line above the daily puzzle, which leads to the steps in Settings', () => {
  vi.stubGlobal('navigator', { userAgent: IPHONE, maxTouchPoints: 5, standalone: false })
  render(<InstallTip closable short />)
  expect(screen.getByRole('link', { name: /Put Bracks on your home screen/ }).getAttribute('href')).toBe('/settings')
  expect(tip()!.textContent).not.toContain('Add to Home Screen')
  fireEvent.click(screen.getByRole('button', { name: 'Close this tip' }))
  expect(tip()).toBeNull()
})

it('has a button on Android once the browser allows it, and disappears after installing', () => {
  on(ANDROID)
  expect(tip()!.textContent).toContain('menu of your browser')
  const prompt = vi.fn(() => Promise.resolve())
  act(() => void window.dispatchEvent(Object.assign(new Event('beforeinstallprompt'), { prompt })))
  fireEvent.click(screen.getByRole('button', { name: 'Install' }))
  expect(prompt).toHaveBeenCalledOnce()
  act(() => void window.dispatchEvent(new Event('appinstalled')))
  expect(tip()).toBeNull()
})
