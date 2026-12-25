import { afterEach, expect, it, vi } from 'vitest'
import { DAILY_DAYS } from '../data/daily'
import { PACKS } from '../data/levels'
import { makeBackup, readBackup } from './backup'
import { readSave } from './save'
import released from './saves/v1.0.json'

const save = readSave(released)!
const at = new Date('2026-12-24T12:00:00Z')

afterEach(() => vi.unstubAllGlobals())

it('gives back everything that was in it', async () => {
  const code = await makeBackup(save, at)
  expect(code).toMatch(/^BRACKS1\.[\w-]+\.$/)
  expect(await readBackup(code)).toEqual({ at, save })
})

it.each([
  ['the Journey', PACKS.slice(0, 1), 4000],
  ['all 1,100 levels and a year of daily puzzles', PACKS, 40_000],
])('stays short enough for one message, also with %s solved', async (_, packs, most) => {
  const levels = Object.fromEntries(packs.flatMap((p) => p.ids).map((id, i) => [id, { stars: 1 + (i % 3), bestTimeMs: 61_234 + i * 7919, bestScore: 900 + ((i * 337) % 2000) }]))
  const solved = Object.fromEntries((packs === PACKS ? DAILY_DAYS : []).map((day, i) => [day, { stars: 1 + (i % 3), bestTimeMs: 51_234 + i * 6841, bestScore: 700 + ((i * 337) % 2000), onDay: i % 4 > 0 }]))
  expect((await makeBackup({ ...save, levels, games: {}, daily: { solved, games: {} } }, at)).length).toBeLessThan(most)
})

it('survives messaging apps: other words around it, and new lines in it', async () => {
  const code = await makeBackup(save, at)
  expect((await readBackup(`My backup: ${code.replace(/(.{40})/g, '$1\n ')} Keep it!`)).save).toEqual(save)
})

it('works in browsers that cannot pack', async () => {
  vi.stubGlobal('CompressionStream', undefined)
  const code = await makeBackup(save, at)
  expect(code).toMatch(/^BRACKS0\./)
  expect((await readBackup(code)).save).toEqual(save)
})

it('says what is wrong with a code, instead of losing progress', async () => {
  const code = await makeBackup(save, at)
  const damaged = `${code.slice(0, 60)}${code[60] === 'A' ? 'B' : 'A'}${code.slice(61)}`
  await expect(readBackup('hello')).rejects.toThrow('not a Bracks code')
  await expect(readBackup(code.slice(0, -20))).rejects.toThrow('end of the code is missing')
  await expect(readBackup(damaged)).rejects.toThrow('damaged')
  const newer = await makeBackup({ ...save, version: 99 as 1 }, at)
  await expect(readBackup(newer)).rejects.toThrow('newer version')
})
