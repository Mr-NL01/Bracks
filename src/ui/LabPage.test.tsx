import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { App } from './App'

afterEach(cleanup)

describe('level lab', () => {
  it('steps through a level with an explanation until it is solved', async () => {
    render(<App path="/debug/lab" />)
    fireEvent.click(screen.getByRole('tab', { name: 'Tier 2' }))
    const next = (await screen.findByRole('button', { name: 'Next step' })) as HTMLButtonElement
    expect(screen.queryByTestId('highlight')).toBeNull()

    fireEvent.click(next)
    expect(screen.getByText(/^Step 1 of/)).toBeTruthy()
    expect(screen.getByTestId('highlight')).toBeTruthy()

    // Only the cells of the current step are lit, however many steps came before.
    for (let i = 0; i < 200 && !next.disabled; i++) {
      fireEvent.click(next)
      const lit = [...document.querySelectorAll('.lit-cell')].map((el) => `${el.getAttribute('x')},${el.getAttribute('y')}`)
      expect(lit.length).toBeGreaterThan(0)
      expect(new Set(lit).size).toBe(lit.length)
    }
    expect(screen.getByText(/solved$/)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Restart' }))
    expect(screen.getByText(/^Step 0 of/)).toBeTruthy()
  })
})
