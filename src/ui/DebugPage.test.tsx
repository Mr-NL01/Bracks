import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { App } from './App'

afterEach(cleanup)

describe('debug page', () => {
  it('opens on /debug and shows the first level as valid', () => {
    render(<App path="/debug" />)
    expect(screen.getByRole('heading', { name: 'Debug · Levels' })).toBeTruthy()
    expect(screen.getByText('test-8x8')).toBeTruthy()
    expect(screen.getByText('✓ valid')).toBeTruthy()
    expect(screen.getByRole('img', { name: '8 by 8 board' })).toBeTruthy()
  })

  it('switches between the three levels', () => {
    render(<App path="/debug/" />)
    fireEvent.click(screen.getByRole('tab', { name: '12×16' }))
    expect(screen.getByText('test-12x16')).toBeTruthy()
    expect(screen.getByRole('img', { name: '12 by 16 board' })).toBeTruthy()
  })

  it('draws more track in the solution than in the puzzle', () => {
    const { container } = render(<App path="/debug" />)
    const count = () => container.querySelectorAll('.plain-board path').length
    const puzzle = count()
    fireEvent.click(screen.getByRole('tab', { name: 'Solution' }))
    expect(count()).toBeGreaterThan(puzzle)
  })
})
