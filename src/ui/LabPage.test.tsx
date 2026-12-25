import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { App } from './App'
import { loadReviews, reviewsAsText } from './labReviews'

afterEach(() => {
  cleanup()
  localStorage.clear()
})

const litCells = () => [...document.querySelectorAll('.lit-cell')].map((el) => `${el.getAttribute('x')},${el.getAttribute('y')}`)

describe('level lab, new level', () => {
  it('steps through a level with an explanation until it is solved', async () => {
    render(<App path="/debug/lab" />)
    fireEvent.click(screen.getByRole('tab', { name: 'New level' }))
    fireEvent.click(screen.getByRole('tab', { name: 'Tier 2' }))
    const next = (await screen.findByRole('button', { name: 'Next step' })) as HTMLButtonElement
    expect(screen.queryByTestId('highlight')).toBeNull()

    fireEvent.click(next)
    expect(screen.getByText(/^Step 1 of/)).toBeTruthy()
    expect(screen.getByTestId('highlight')).toBeTruthy()

    // Only the cells of the current step are lit, however many steps came before.
    for (let i = 0; i < 200 && !next.disabled; i++) {
      fireEvent.click(next)
      const lit = litCells()
      expect(lit.length).toBeGreaterThan(0)
      expect(new Set(lit).size).toBe(lit.length)
    }
    expect(screen.getByText(/solved$/)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Start' }))
    expect(screen.getByText(/^Step 0 of/)).toBeTruthy()
  })
})

describe('level lab, pool', () => {
  it('filters by size and tier', async () => {
    render(<App path="/debug/lab" />)
    fireEvent.change(await screen.findByLabelText('Size'), { target: { value: '8x8' } })
    fireEvent.change(screen.getByLabelText('Tier'), { target: { value: '3' } })
    expect(screen.getByText('1 of 30')).toBeTruthy()
    expect(screen.getByRole('img', { name: '8 by 8 board' })).toBeTruthy()
  })

  it('starts with the picks saved in the project', () => {
    expect(loadReviews()['12x16-20009']?.note).toMatch(/too many givens/)
  })

  it('remembers votes and notes, keeps the voted level on screen, and exports them', async () => {
    render(<App path="/debug/lab" />)
    fireEvent.change(await screen.findByLabelText('Show'), { target: { value: 'open' } })
    const before = Object.values(loadReviews()).filter((r) => r.vote === 'approved').length
    const id = screen.getByLabelText(/^Note for/).closest('label')!.textContent!.replace('Note for ', '')
    fireEvent.click(screen.getByRole('button', { name: '✓ Approve' }))
    fireEvent.change(screen.getByLabelText(/^Note for/), { target: { value: 'nice spiral' } })
    expect(screen.getByLabelText(`Note for ${id}`)).toBeTruthy()
    expect(screen.getByText(new RegExp(`^${before + 1} approved`))).toBeTruthy()
    expect(reviewsAsText(loadReviews())).toContain(`- ${id}: nice spiral\n`)

    // After moving on, it is gone from the "To review" list.
    fireEvent.click(screen.getByRole('button', { name: 'Next ›' }))
    expect(screen.queryByLabelText(`Note for ${id}`)).toBeNull()

    cleanup()
    render(<App path="/debug/lab" />)
    expect(await screen.findByText(new RegExp(`^${before + 1} approved`))).toBeTruthy()
    expect(loadReviews()[id]).toEqual({ vote: 'approved', note: 'nice spiral' })
  })
})
