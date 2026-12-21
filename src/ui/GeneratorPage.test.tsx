import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { App } from './App'

afterEach(cleanup)

// jsdom has no Web Worker, so the page generates on the main thread here.
describe('generator page', () => {
  it('opens on /debug/generator', () => {
    render(<App path="/debug/generator" />)
    expect(screen.getByRole('heading', { name: 'Debug · Generator' })).toBeTruthy()
  })

  it('generates a valid level for the chosen size and seed', async () => {
    render(<App path="/debug/generator" />)
    fireEvent.change(screen.getByLabelText('Size'), { target: { value: '0' } })
    fireEvent.change(screen.getByLabelText('Seed'), { target: { value: '5' } })
    fireEvent.click(screen.getByRole('button', { name: 'Generate' }))
    await waitFor(() => expect(screen.getByText('✓ valid, one solution')).toBeTruthy())
    expect(screen.getByText('8×8 · seed 5')).toBeTruthy()
    expect(screen.getByRole('img', { name: '8 by 8 board' })).toBeTruthy()
  })
})
