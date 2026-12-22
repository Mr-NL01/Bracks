import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import pool from '../data/pool.json'
import type { Level } from '../engine/level'
import { App } from './App'
import { boardAt, sampleLevels } from './boardSamples'
import { SIZES } from './sizes'

afterEach(cleanup)

const samples = sampleLevels(pool as Level[])

describe('board samples', () => {
  it('has every size at every tier', () => {
    expect(samples).toHaveLength(SIZES.length * 4)
  })

  it('fills in more track as the level progresses', () => {
    const level = samples[0]!
    const track = (p: 'start' | 'halfway' | 'solved') => JSON.stringify(boardAt(level, p))
    expect(new Set([track('start'), track('halfway'), track('solved')]).size).toBe(3)
  })
})

describe('game board pages', () => {
  it('lists the levels and keeps the chosen progress in the links', async () => {
    render(<App path="/debug/board" />)
    fireEvent.click(await screen.findByRole('tab', { name: 'Solved' }))
    const links = screen.getAllByRole('link').map((a) => a.getAttribute('href'))
    expect(links).toContain('/debug/board/32/solved')
  })

  it('shows a level with its number, timer and every clue', async () => {
    const { container } = render(<App path="/debug/board/32/start" />)
    const level = samples[31]!
    expect(await screen.findByRole('heading', { name: 'Level 32' })).toBeTruthy()
    expect(screen.getByRole('timer').textContent).toBe('0:00')
    expect(screen.getByRole('img', { name: `${level.w} by ${level.h} board` })).toBeTruthy()
    const clues = [...container.querySelectorAll('.game-clues text')].map((t) => Number(t.textContent))
    expect(clues).toEqual([...level.cols, ...level.rows])
    expect(screen.getByRole('link', { name: 'Back' }).getAttribute('href')).toBe('/debug/board/start')
  })

  it('shows the Fit button only while zoomed in', async () => {
    const { container } = render(<App path="/debug/board/32/halfway" />)
    await screen.findByRole('heading', { name: 'Level 32' })
    const board = container.querySelector<HTMLElement>('.game-board')!
    const before = board.dataset.cell
    expect(screen.queryByRole('button', { name: 'Fit' })).toBeNull()
    fireEvent.wheel(board, { deltaY: -80, ctrlKey: true, clientX: 200, clientY: 250 })
    expect(Number(board.dataset.cell)).toBeGreaterThan(Number(before))
    fireEvent.click(screen.getByRole('button', { name: 'Fit' }))
    expect(board.dataset.cell).toBe(before)
    expect(screen.queryByRole('button', { name: 'Fit' })).toBeNull()
  })

  it('says so when a level does not exist', async () => {
    render(<App path="/debug/board/999" />)
    expect(await screen.findByText('This level does not exist.')).toBeTruthy()
  })
})
