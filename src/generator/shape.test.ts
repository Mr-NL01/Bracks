import { expect, it } from 'vitest'
import { levelFromPath, type Level, type Port } from '../engine/level'
import { likeness, shape } from './shape'

const level = (w: number, h: number, entry: Port, moves: string, exitSide: Port['side']): Level => levelFromPath({ id: moves, w, h, entry, moves, exitSide })

// Along the top and down the right side, and the same mirrored and turned.
const corner = level(4, 3, { r: 0, c: 0, side: 'W' }, 'EEESS', 'S')
const mirrored = level(4, 3, { r: 0, c: 3, side: 'E' }, 'WWWSS', 'S')
const turned = level(3, 4, { r: 0, c: 2, side: 'N' }, 'SSSWW', 'W')
const straight = level(4, 3, { r: 0, c: 0, side: 'W' }, 'EEE', 'E')
const middle = level(4, 3, { r: 1, c: 0, side: 'W' }, 'EEE', 'E')

it('sees that a level is another one mirrored or turned', () => {
  expect(shape(mirrored)).toBe(shape(corner))
  expect(shape(turned)).toBe(shape(corner))
  expect(shape(straight)).not.toBe(shape(corner))
  expect(likeness(corner, mirrored)).toBe(1)
  expect(likeness(corner, turned)).toBe(1)
})

it('tells how much of two routes is the same', () => {
  // 3 steps out of 5, and all 3.
  expect(likeness(corner, straight)).toBe(6 / 8)
  expect(likeness(straight, corner)).toBe(6 / 8)
  expect(likeness(straight, middle)).toBe(0)
  const half = level(4, 3, { r: 0, c: 0, side: 'W' }, 'ESEES', 'S')
  expect(likeness(corner, half)).toBeCloseTo(2 / 5)
  expect(likeness(corner, level(5, 3, { r: 0, c: 0, side: 'W' }, 'EEESS', 'S'))).toBe(0)
})
