import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import pool from '../data/pool.json'
import { boardFromLevel } from '../engine/setup'
import type { Level } from '../engine/level'
import { baseline } from './geometry'
import { GameBoard } from './GameBoard'

afterEach(cleanup)

describe('centred text', () => {
  it('puts the baseline half a digit below the middle', () => {
    expect(baseline(10, 20)).toBeCloseTo(17)
  })

  it("does not lean on the browser's own centring, which is off on iPhone", () => {
    const level = (pool as Level[])[0]!
    const { container } = render(<GameBoard level={level} board={boardFromLevel(level)} />)
    expect(container.querySelectorAll('text').length).toBeGreaterThan(level.w + level.h)
    expect(container.querySelector('[dominant-baseline]')).toBeNull()
  })
})
