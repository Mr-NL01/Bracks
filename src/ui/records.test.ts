import { beforeEach, expect, it } from 'vitest'
import { recordTime } from './records'

beforeEach(() => sessionStorage.clear())

it('only calls a time the best when it beats an earlier one', () => {
  expect(recordTime('a', 60_000)).toEqual({ previous: null, isBest: false })
  expect(recordTime('a', 70_000)).toEqual({ previous: 60_000, isBest: false })
  expect(recordTime('a', 50_000)).toEqual({ previous: 60_000, isBest: true })
  expect(recordTime('b', 40_000).previous).toBeNull()
})

it('does not count a difference you cannot see', () => {
  recordTime('a', 60_900)
  expect(recordTime('a', 60_100).isBest).toBe(false)
  expect(recordTime('a', 59_900)).toEqual({ previous: 60_100, isBest: true })
})
