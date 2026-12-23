import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import pool from '../data/pool.json'
import { markTrack } from '../engine/game'
import { boardFromLevel } from '../engine/setup'
import type { Level } from '../engine/level'
import { baseline } from './geometry'
import { GameBoard } from './GameBoard'

afterEach(cleanup)

describe('centred text', () => {
  it('puts the baseline half a digit below the middle', () => {
    expect(baseline(10, 20, 0.7)).toBeCloseTo(17)
  })

  it("does not lean on the browser's own centring, which is off on iPhone", () => {
    const level = (pool as Level[])[0]!
    const start = boardFromLevel(level)
    const cells = level.rows.flatMap((_, r) => level.cols.map((_, c) => ({ r, c })))
    const board = cells.map((cell) => markTrack(start, cell)).find((b) => b !== null)!
    const { container } = render(<GameBoard level={level} board={board} />)
    // Every clue and one `?` tile; loose ends have no `?` of their own.
    expect(container.querySelectorAll('text')).toHaveLength(level.w + level.h + 1)
    expect(container.querySelector('[dominant-baseline]')).toBeNull()
  })
})
