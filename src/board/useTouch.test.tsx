import { cleanup, createEvent, fireEvent, render } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { levelFromPath } from '../engine/level'
import { boardFromLevel } from '../engine/setup'
import { GameBoard } from './GameBoard'
import type { Touch } from './touch'

afterEach(cleanup)

it('follows every finger position after a slow frame, so no corner is cut', () => {
  const level = levelFromPath({ id: 'corner', w: 5, h: 5, entry: { r: 0, c: 0, side: 'W' }, moves: 'EEEESSSS', exitSide: 'S' })
  const touch = { down: vi.fn(), move: vi.fn(), up: vi.fn(), pinch: vi.fn(), cancel: vi.fn() } satisfies Touch
  const { container } = render(<GameBoard level={level} board={boardFromLevel(level)} touch={touch} />)
  const board = container.querySelector('.game-board')!
  fireEvent.pointerDown(board, { pointerId: 1, clientX: 100, clientY: 200 })
  const move = createEvent.pointerMove(board, { pointerId: 1, clientX: 200, clientY: 300 })
  const point = (clientX: number, clientY: number, timeStamp: number) => ({ clientX, clientY, timeStamp })
  Object.assign(move, { getCoalescedEvents: () => [point(200, 200, 10), point(200, 300, 20)] })
  fireEvent(board, move)
  expect(touch.move.mock.calls.map(([, time]) => time as number)).toEqual([10, 20])
  const [[corner], [end]] = touch.move.mock.calls as [[{ x: number; y: number }], [{ x: number; y: number }]]
  expect(corner.x).toBeCloseTo(end.x)
  expect(corner.y).toBeLessThan(end.y)
})
