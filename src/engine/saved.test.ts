import { describe, expect, it } from 'vitest'
import { LEVELS } from '../data/levels'
import { cellView } from './board'
import { createCheck } from './check'
import { connect, createGame, toggleX, type Cell } from './game'
import { routeCells } from './route'
import type { SavedGame } from './saved'
import { boardFromLevel } from './setup'

const level = LEVELS[0]!
const start = boardFromLevel(level)
const cells: Cell[] = Array.from({ length: level.w * level.h }, (_, i) => ({ r: Math.floor(i / level.w), c: i % level.w }))
const empty = cells.filter(({ r, c }) => cellView(start, r, c).kind === 'empty')
const wrong = empty.find((cell) => !createCheck(level).track(cell))!

/** A game with an X, two connections and a mistake, 7 seconds in. */
function halfway() {
  let time = 1000
  const game = createGame(start, level, () => time)
  game.commit(toggleX(game.board, wrong)!, wrong)
  for (const { r, c, to } of routeCells(level).slice(0, 2)) game.commit(connect(game.board, { r, c }, to, start) ?? game.board, { r, c })
  game.mistake({ cell: wrong, side: null })
  time += 7000
  return game
}

/** As it comes back from the phone's storage. */
const reopen = (saved: SavedGame, now = () => 0) => createGame(start, level, now, JSON.parse(JSON.stringify(saved)) as SavedGame)

describe('a saved game', () => {
  it('has nothing to save before the first move', () => {
    expect(createGame(start, level).save()).toBeNull()
  })

  it('goes on exactly where it was', () => {
    const game = halfway()
    const again = reopen(game.save()!)
    expect(again.view()).toEqual({ ...game.view(), at: null, gain: null, missed: null, score: { ...game.view().score, combo: 0 } })
    expect(again.view().hearts).toBe(2)
    expect(again.elapsed()).toBe(7000)
    expect(again.save()).toEqual(game.save())
  })

  it('can still undo every move', () => {
    const game = halfway()
    const again = reopen(game.save()!)
    while (game.view().canUndo) {
      game.undo()
      again.undo()
      expect(again.board).toEqual(game.board)
    }
    expect(again.view().canUndo).toBe(false)
    expect(again.board).toEqual(start)
  })

  it('does not give points twice, and only counts time once the player is back', () => {
    const game = halfway()
    const { points } = game.view().score
    expect(points).toBeGreaterThan(0)
    let time = 50_000
    const again = reopen(game.save()!, () => time)
    time += 3000
    expect(again.elapsed()).toBe(7000)
    again.setActive(true)
    time += 2000
    expect(again.elapsed()).toBe(9000)
    const found = again.board
    again.undo()
    again.commit(found)
    expect(again.view().score.points).toBe(points)
  })

  it('still knows that the hearts ran out', () => {
    const game = halfway()
    game.mistake({ cell: wrong, side: null })
    game.mistake({ cell: wrong, side: null })
    expect(reopen(game.save()!).view()).toMatchObject({ status: 'outOfHearts', hearts: 0, mistakes: 3 })
  })

  it('starts over when it does not fit the level', () => {
    const saved = halfway().save()!
    for (const bad of [{ board: '012' }, { board: saved.board.replace(/./, '7') }, { past: [[99999, 1]] }]) {
      const again = reopen({ ...saved, ...bad })
      expect(again.view()).toMatchObject({ board: start, hearts: 3 })
      expect(again.save()).toBeNull()
    }
  })
})
