import { expect, it } from 'vitest'
import { starsFor } from './stars'

it.each([
  [0, 0, false, 3],
  [1, 0, false, 2],
  [0, 1, false, 2],
  [1, 1, false, 1],
  [2, 0, false, 1],
  [3, 0, true, 1],
])('%i mistakes and %i hints (kept going: %s) give %i stars', (mistakes, hints, keptGoing, stars) => {
  expect(starsFor({ mistakes, hints, keptGoing })).toBe(stars)
})
