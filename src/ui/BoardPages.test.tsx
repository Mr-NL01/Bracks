import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { fitView } from '../board/view'
import { DEFAULT_TUNING } from '../data/config'
import pool from '../data/pool.json'
import { cellView } from '../engine/board'
import { createCheck } from '../engine/check'
import type { Level } from '../engine/level'
import { App } from './App'
import { boardAt, sampleLevels } from './boardSamples'
import { SIZES } from './sizes'
import { getTuning } from './tuning'

afterEach(cleanup)

const samples = sampleLevels(pool as Level[])

/** Screen position of the first open cell that fits, at the size the board has in tests. */
function cellAt(level: Level, fits: (cell: { r: number; c: number }) => boolean) {
  const board = boardAt(level, 'start')
  const view = fitView(level, { width: 390, height: 520 })
  for (let r = 0; r < level.h; r++) {
    for (let c = 0; c < level.w; c++) {
      if (cellView(board, r, c).kind === 'empty' && fits({ r, c })) {
        return { clientX: view.x + (c + 0.5) * view.cell, clientY: view.y + (r + 0.5) * view.cell }
      }
    }
  }
  throw new Error('no such cell')
}

describe('board samples', () => {
  it('has every size at every tier', () => {
    expect(samples).toHaveLength(SIZES.length * 4)
  })

  it('fills in more track as the level progresses', () => {
    const level = samples[0]!
    const track = (p: 'start' | 'halfway' | 'almost') => JSON.stringify(boardAt(level, p))
    expect(new Set([track('start'), track('halfway'), track('almost')]).size).toBe(3)
  })
})

describe('almost finished samples', () => {
  it('are never solved yet, but close', () => {
    for (const level of samples) {
      const progress = createCheck(level).progress(boardAt(level, 'almost'))
      expect(progress).toBeGreaterThan(0.5)
      expect(progress).toBeLessThan(1)
    }
  })
})

describe('game board pages', () => {
  it('lists the levels and keeps the chosen progress in the links', async () => {
    render(<App path="/debug/board" />)
    fireEvent.click(await screen.findByRole('tab', { name: 'Almost' }))
    const links = screen.getAllByRole('link').map((a) => a.getAttribute('href'))
    expect(links).toContain('/debug/board/32/almost')
  })

  it('shows a level with its number, timer and every clue', async () => {
    const { container } = render(<App path="/debug/board/32/start" />)
    const level = samples[31]!
    expect(await screen.findByRole('heading', { name: 'Level 32' })).toBeTruthy()
    expect(screen.getByText(`${level.w}×${level.h}`)).toBeTruthy()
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

  it('can be played: X, mistakes, out of hearts, and starting over', async () => {
    const { container } = render(<App path="/debug/board/1/start" />)
    await screen.findByRole('heading', { name: 'Level 1' })
    const board = container.querySelector<HTMLElement>('.game-board')!
    const level = samples[0]!
    const check = createCheck(level)
    const tap = (at: { clientX: number; clientY: number }) => {
      fireEvent.pointerDown(board, { pointerId: 1, ...at })
      fireEvent.pointerUp(board, { pointerId: 1, ...at })
    }
    const marks = (kind: string) => container.querySelectorAll(`[data-mark="${kind}"]`).length
    const undo = screen.getByRole<HTMLButtonElement>('button', { name: 'Undo' })
    expect(undo.disabled).toBe(true)
    tap(cellAt(level, (cell) => !check.track(cell)))
    expect(marks('x')).toBe(1)
    fireEvent.click(undo)
    expect(marks('x')).toBe(0)

    const track = cellAt(level, check.track)
    tap(track)
    tap(track)
    expect(marks('unknown')).toBe(1)
    fireEvent.click(undo)
    // A ? where there is no track costs a heart and becomes an X.
    const status = () => screen.getByRole('img', { name: /hearts/ }).getAttribute('aria-label')
    const found: string[] = []
    for (const left of [2, 1, 0]) {
      const at = cellAt(level, (cell) => !check.track(cell) && !found.includes(`${cell.r},${cell.c}`) && !!found.push(`${cell.r},${cell.c}`))
      tap(at)
      tap(at)
      expect(status()).toBe(`${left} of 3 hearts`)
      expect(marks('x')).toBe(3 - left)
      expect(marks('mistake')).toBe(1)
      expect(container.querySelectorAll('.heart-half')).toHaveLength(2)
    }
    expect(screen.getByRole('dialog', { name: 'Out of hearts' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Keep going' }))
    expect(status()).toBe('3 of 3 hearts')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('keeps touches on the board from the browser, but not those on buttons', async () => {
    const { container } = render(<App path="/debug/board/32/start" />)
    await screen.findByRole('heading', { name: 'Level 32' })
    const board = container.querySelector<HTMLElement>('.game-board')!
    // fireEvent returns false when the default was prevented.
    expect(fireEvent.touchStart(board)).toBe(false)
    fireEvent.wheel(board, { deltaY: -80, ctrlKey: true, clientX: 200, clientY: 250 })
    expect(fireEvent.touchStart(screen.getByRole('button', { name: 'Fit' }))).toBe(true)
  })

  it('has a tuning panel that remembers its settings', async () => {
    render(<App path="/debug/board/1/start" />)
    fireEvent.click(await screen.findByRole('button', { name: 'Tune' }))
    fireEvent.change(screen.getByRole('slider', { name: 'Double tap time' }), { target: { value: '400' } })
    expect(getTuning().doubleTapMs).toBe(400)
    expect(JSON.parse(localStorage.getItem('bracks-tuning')!)).toMatchObject({ doubleTapMs: 400 })
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }))
    expect(getTuning()).toEqual(DEFAULT_TUNING)
    fireEvent.click(screen.getByRole('button', { name: 'Done' }))
    expect(screen.queryByRole('slider')).toBeNull()
  })

  it('tells the player to connect the track once every track cell is found', async () => {
    const { container } = render(<App path="/debug/board/1/start" />)
    await screen.findByRole('heading', { name: 'Level 1' })
    const board = container.querySelector<HTMLElement>('.game-board')!
    const level = samples[0]!
    const { track } = createCheck(level)
    const start = boardAt(level, 'start')
    const view = fitView(level, { width: 390, height: 520 })
    for (let r = 0; r < level.h; r++) {
      for (let c = 0; c < level.w; c++) {
        if (!track({ r, c }) || cellView(start, r, c).kind !== 'empty') continue
        expect(screen.getByRole('status').textContent).toBe('')
        const at = { pointerId: 1, clientX: view.x + (c + 0.5) * view.cell, clientY: view.y + (r + 0.5) * view.cell }
        for (let i = 0; i < 2; i++) {
          fireEvent.pointerDown(board, at)
          fireEvent.pointerUp(board, at)
        }
      }
    }
    expect(screen.getByRole('status').textContent).toBe('All track cells found! Now connect them.')
    // Everything the player did is animated; undo just takes it away.
    expect(container.querySelector('.gain')?.textContent).toMatch(/^\+\d+0$/)
    expect(container.querySelector('.questions .pop')).toBeTruthy()
    expect(container.querySelector('.clue.pop')).toBeTruthy()
    expect(container.querySelector('.clue.done path')).toBeNull()
    const popped = container.querySelectorAll('.questions .pop').length
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(container.querySelectorAll('.questions .pop')).toHaveLength(popped - 1)
  })

  it('does not animate the board a level opens with', async () => {
    const { container } = render(<App path="/debug/board/1/almost" />)
    await screen.findByRole('heading', { name: 'Level 1' })
    expect(container.querySelectorAll('.rails path').length).toBeGreaterThan(20)
    expect(container.querySelector('.grow, .draw, .pop, .gain, .shimmer')).toBeNull()
  })

  it('gives each pack its own colour', async () => {
    const { container } = render(<App path="/debug/board/3/start" />)
    await screen.findByRole('heading', { name: 'Level 3' })
    expect(container.querySelector<HTMLElement>('.game')!.dataset.pack).toBe('3')
  })

  it('says so when a level does not exist', async () => {
    render(<App path="/debug/board/999" />)
    expect(await screen.findByText('This level does not exist.')).toBeTruthy()
  })
})
