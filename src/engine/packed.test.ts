import { expect, it } from 'vitest'
import raw from '../data/levels.json'
import { parseLevel } from './level'
import { packedId, packLevel, unpackLevel } from './packed'

const levels = raw.map((l) => parseLevel(l))

it('turns a level into one short line and back, without losing anything', () => {
  for (const level of levels) {
    const line = packLevel(level)
    expect(line.length, level.id).toBeLessThan(200)
    expect(packedId(`${level.w}x${level.h}`, line)).toBe(level.id)
    // Only the difficulty is left out: in a pack, that is the page.
    expect({ ...unpackLevel(level.w, level.h, line), difficulty: level.difficulty }).toEqual(level)
  }
})

it('refuses a damaged line', () => {
  expect(() => unpackLevel(8, 8, '11001 0.1')).toThrow('8x8-11001: damaged level')
})
