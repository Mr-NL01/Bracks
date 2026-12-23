import { describe, expect, it } from 'vitest'
import { connect, crossOut, markTrack, type Cell } from '../engine/game'
import { levelFromPath } from '../engine/level'
import { boardFromLevel } from '../engine/setup'
import { nextNews, noNews } from './news'

// In at (0, 0), right, down and out again at (1, 0): rows 0 and 1 have two track cells, columns 0 and 1 too.
const level = levelFromPath({ id: 'bend', w: 5, h: 5, entry: { r: 0, c: 0, side: 'W' }, moves: 'ESW', exitSide: 'W' })
const start = boardFromLevel(level)
const at: Cell = { r: 0, c: 1 }

describe('news on the board', () => {
  it('has nothing to animate when a level opens', () => {
    const news = noNews(start)
    expect([news.cells.size, news.clues.size, news.lines.size]).toEqual([0, 0, 0])
  })

  it('knows the new cell and the clue that became right, but not lines without any track', () => {
    const board = markTrack(start, at)!
    const news = nextNews(noNews(start), level, board, at)
    expect([...news.cells]).toEqual([[1, { id: 1, growth: undefined }]])
    expect([...news.clues]).toEqual(['row0'])
    expect(news.lines.size).toBe(0)
  })

  it('lights up a line once it is full, and only once', () => {
    let board = markTrack(start, at)!
    let news = nextNews(noNews(start), level, board, at)
    board = crossOut(board, [{ r: 0, c: 2 }, { r: 0, c: 3 }])
    news = nextNews(news, level, board, { r: 0, c: 3 })
    expect(news.lines.size).toBe(0)
    board = crossOut(board, [{ r: 0, c: 4 }])
    news = nextNews(news, level, board, { r: 0, c: 4 })
    expect([...news.lines]).toEqual([['row0', 3]])
    news = nextNews(news, level, crossOut(board, [{ r: 4, c: 4 }]), { r: 4, c: 4 })
    expect(news.lines.get('row0')).toBe(3)
  })

  it('gives new track a way to grow', () => {
    const news = nextNews(noNews(start), level, connect(start, { r: 0, c: 0 }, 'E')!, at)
    expect(news.cells.get(0)?.growth).toBeTruthy()
    expect(news.cells.get(1)?.growth).toBeTruthy()
  })

  it('does not animate undo, and forgets what was undone', () => {
    const board = markTrack(start, at)!
    const news = nextNews(nextNews(noNews(start), level, board, at), level, start, null)
    expect([news.cells.size, news.clues.size]).toEqual([0, 0])
    expect(nextNews(news, level, board, null).cells.size).toBe(0)
  })
})
