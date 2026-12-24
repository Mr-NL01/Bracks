import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { UPDATES } from '../data/config'

/** A service worker as the phone shows it to the page. */
class Worker extends EventTarget {
  state = 'installing'
  postMessage = vi.fn()
  become(state: string) {
    this.state = state
    this.dispatchEvent(new Event('statechange'))
  }
}

class Registration extends EventTarget {
  waiting: Worker | null = null
  installing: Worker | null = null
  update = vi.fn(() => Promise.resolve())
  find(): Worker {
    this.installing = new Worker()
    this.dispatchEvent(new Event('updatefound'))
    return this.installing
  }
}

/** The app opens; `controller` is set when the game was on the phone already. */
async function start(controller: object | null, registration = new Registration()) {
  vi.resetModules()
  const phone = Object.assign(new EventTarget(), { controller, register: vi.fn(() => Promise.resolve(registration)) })
  vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { serviceWorker: phone }))
  const { followUpdates, installUpdate } = await import('./updates')
  const { UpdateNotice } = await import('./UpdateNotice')
  render(<UpdateNotice />)
  await act(() => followUpdates(phone as unknown as ServiceWorkerContainer))
  return { phone, registration, installUpdate }
}

const notice = () => screen.queryByText('There is a new version')

beforeEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

it('says nothing the first time the game is stored', async () => {
  const { registration } = await start(null)
  act(() => registration.find().become('installed'))
  expect(notice()).toBeNull()
})

it('tells when a new version is ready, and not before', async () => {
  const { registration } = await start({})
  const worker = registration.find()
  expect(notice()).toBeNull()
  act(() => worker.become('installed'))
  expect(notice()).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Update' }))
  expect(worker.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' })
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Updating' }).disabled).toBe(true)
})

it('also finds one that was waiting already', async () => {
  const registration = new Registration()
  registration.waiting = new Worker()
  registration.waiting.state = 'installed'
  await start({}, registration)
  expect(notice()).toBeTruthy()
})

it('loads the page again once, when the new version takes over or takes too long', async () => {
  const { phone, registration, installUpdate } = await start({})
  act(() => registration.find().become('installed'))
  vi.useFakeTimers()
  const reload = vi.fn()
  installUpdate(reload)
  expect(reload).not.toHaveBeenCalled()
  phone.dispatchEvent(new Event('controllerchange'))
  vi.advanceTimersByTime(UPDATES.patience + 1)
  expect(reload).toHaveBeenCalledTimes(1)
})

it('looks for a new version when the player comes back after a while', async () => {
  vi.useFakeTimers()
  const { registration } = await start({})
  const back = () => document.dispatchEvent(new Event('visibilitychange'))
  back()
  expect(registration.update).not.toHaveBeenCalled()
  vi.advanceTimersByTime(UPDATES.checkEvery)
  back()
  back()
  expect(registration.update).toHaveBeenCalledTimes(1)
})
