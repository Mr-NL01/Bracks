import { describe, expect, it } from 'vitest'
import { SIZES } from '../ui/sizes'
import { CLUE_GUTTER, EDGE, MAX_CELL, MAX_ZOOMED_CELL, clampView, fitCell, fitView, isZoomed, pinchView, pinned } from './view'

const size = { width: 390, height: 500 }
const big = { w: 12, h: 16 }

describe('fitting', () => {
  it('shows the whole board at every size, on small and large phones', () => {
    for (const phone of [{ width: 375, height: 400 }, size, { width: 430, height: 700 }]) {
      for (const [w, h] of SIZES) {
        const v = fitView({ w, h }, phone)
        expect(v.x).toBeGreaterThanOrEqual(CLUE_GUTTER - 0.01)
        expect(v.y).toBeGreaterThanOrEqual(CLUE_GUTTER - 0.01)
        expect(v.x + v.cell * w).toBeLessThanOrEqual(phone.width - EDGE + 0.01)
        expect(v.y + v.cell * h).toBeLessThanOrEqual(phone.height - EDGE + 0.01)
        expect(isZoomed(v, { w, h }, phone)).toBe(false)
      }
    }
  })
})

describe('tablets', () => {
  it('shows the whole board, both upright and sideways, with bigger cells than a phone but not huge ones', () => {
    const ipads = [[744, 961], [820, 1008], [1024, 1194], [1180, 648], [1366, 852]] as const
    for (const [w, h] of SIZES) {
      for (const [width, height] of ipads) {
        const cell = fitCell({ w, h }, { width, height })
        expect(cell * w + CLUE_GUTTER + EDGE).toBeLessThanOrEqual(width)
        expect(cell * h + CLUE_GUTTER + EDGE).toBeLessThanOrEqual(height)
        expect(cell).toBeGreaterThan(36)
        expect(cell).toBeLessThanOrEqual(MAX_CELL)
      }
    }
  })
})

describe('zooming', () => {
  const fit = fitView(big, size)
  const finger = { x: 200, y: 250 }

  it('keeps the spot between the fingers in place', () => {
    const v = pinchView(fit, 2, finger, finger, big, size)
    expect(v.cell).toBeCloseTo(fit.cell * 2)
    expect((finger.x - v.x) / v.cell).toBeCloseTo((finger.x - fit.x) / fit.cell)
    expect((finger.y - v.y) / v.cell).toBeCloseTo((finger.y - fit.y) / fit.cell)
    expect(isZoomed(v, big, size)).toBe(true)
  })

  it('moves along with two fingers', () => {
    const v = pinchView(fit, 2, finger, finger, big, size)
    const moved = pinchView(v, 1, finger, { x: 180, y: 230 }, big, size)
    expect(moved.x).toBeCloseTo(v.x - 20)
    expect(moved.y).toBeCloseTo(v.y - 20)
  })

  it('stays within limits and never loses the board', () => {
    expect(pinchView(fit, 100, finger, finger, big, size).cell).toBe(MAX_ZOOMED_CELL)
    expect(pinchView(fit, 0.1, finger, finger, big, size)).toEqual(fit)
    const zoomed = pinchView(fit, 2, finger, finger, big, size)
    const farLeft = clampView({ ...zoomed, x: -9999, y: 9999 }, big, size)
    expect(farLeft.x + farLeft.cell * big.w).toBeCloseTo(size.width - EDGE)
    expect(farLeft.y).toBe(CLUE_GUTTER)
  })

  it('pins the clues to the screen edge once the grid slides past it', () => {
    expect(pinned(100)).toBe(100 - CLUE_GUTTER)
    expect(pinned(-50)).toBe(0)
  })

  it('gives small boards a bigger cell than large ones', () => {
    expect(fitCell({ w: 8, h: 8 }, size)).toBeGreaterThan(fitCell(big, size))
  })
})
