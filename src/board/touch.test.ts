import { describe, expect, it } from 'vitest'
import { DEFAULT_TUNING } from '../data/config'
import { cellView, cloneBoard, createBoard, EdgeState, placePiece, setEdge, trackSides, type Board } from '../engine/board'
import { connect, createGame, markTrack } from '../engine/game'
import type { Side } from '../engine/pieces'
import { createTouch, type Tuning } from './touch'

/** Plays on a board with positions in cells: (1.5, 0.5) is the middle of row 0, column 1. */
function play(setup: (b: Board) => void = () => {}, change: Partial<Tuning> = {}) {
  const start = createBoard(10, 10)
  setup(start)
  const game = createGame(start)
  const touch = createTouch(game, () => ({ ...DEFAULT_TUNING, ...change }))
  let time = 1000
  return {
    game,
    touch,
    start,
    kind: (r: number, c: number) => cellView(game.view().board, r, c).kind,
    /** All cells: . empty, x, ? unknown, - stub, # piece */
    row: (r: number) =>
      Array.from({ length: 10 }, (_, c) => {
        const { kind } = cellView(game.view().board, r, c)
        return { empty: '.', x: 'x', unknownTrack: '?', stub: '-', piece: '#', invalid: '!' }[kind]
      }).join(''),
    /** The Undo button. */
    undo: game.undo,
    tap(x: number, y: number, wait = 1000) {
      time += wait
      touch.down({ x, y }, time)
      time += 40
      touch.up(time)
    },
    slide(...points: [number, number][]) {
      time += 1000
      points.forEach(([x, y], i) => (i === 0 ? touch.down({ x, y }, time) : touch.move({ x, y }, time + 100 * i)))
      touch.up(time + 300)
    },
  }
}

const stubLeft = (b: Board) => placePiece(b, 2, 0, 'H')

describe('taps', () => {
  it('one tap puts an X, a later tap clears it', () => {
    const p = play()
    p.tap(3.5, 4.5)
    expect(p.kind(4, 3)).toBe('x')
    p.tap(3.5, 4.5)
    expect(p.kind(4, 3)).toBe('empty')
  })

  it('a double tap puts a ? as one undo', () => {
    const p = play()
    p.tap(3.5, 4.5)
    p.tap(3.5, 4.5, 100)
    expect(p.kind(4, 3)).toBe('unknownTrack')
    p.undo()
    expect(p.game.board).toBe(p.start)
  })

  it('a double tap on an X gives a ? and undo brings the X back', () => {
    const p = play()
    p.tap(3.5, 4.5)
    p.tap(3.5, 4.5, 800)
    p.tap(3.5, 4.5, 800)
    expect(p.kind(4, 3)).toBe('x')
    p.tap(3.5, 4.5, 800)
    p.tap(3.5, 4.5, 100)
    expect(p.kind(4, 3)).toBe('unknownTrack')
    p.undo()
    expect(p.kind(4, 3)).toBe('x')
  })

  it('counts fast taps on different cells one by one', () => {
    const p = play()
    for (let c = 0; c < 10; c++) p.tap(c + 0.5, 0.5, 60)
    expect(p.row(0)).toBe('xxxxxxxxxx')
  })

  it('forgives a second tap that lands just over the edge', () => {
    const p = play()
    p.tap(3.85, 4.5)
    p.tap(4.05, 4.5, 100)
    expect(p.row(4)).toBe('...?......')
  })

  it('follows the tuned double tap time', () => {
    const p = play(undefined, { doubleTapMs: 400 })
    p.tap(3.5, 4.5)
    p.tap(3.5, 4.5, 350)
    expect(p.kind(4, 3)).toBe('unknownTrack')
  })

  it('does nothing on track, and nothing far outside the grid', () => {
    const p = play(stubLeft)
    p.tap(0.5, 2.5)
    p.tap(0.5, 2.5, 100)
    p.tap(5.5, 10.8)
    expect(p.game.board).toBe(p.start)
    p.tap(5.5, 10.2)
    expect(p.kind(9, 5)).toBe('x')
  })

  it('does not see a double tap after an undo in between', () => {
    const p = play()
    p.tap(3.5, 4.5)
    p.undo()
    p.tap(3.5, 4.5, 100)
    expect(p.kind(4, 3)).toBe('x')
  })
})

describe('track slides', () => {
  it('lays a whole row in one fast swipe', () => {
    const p = play(stubLeft)
    p.slide([0.5, 2.5], [9.5, 2.5])
    expect(p.row(2)).toBe('#########-')
    p.undo()
    expect(p.game.board).toBe(p.start)
  })

  it('stays straight when the finger wobbles', () => {
    const p = play(stubLeft)
    p.slide([0.5, 2.5], [2, 2.95], [3.4, 3.1], [5, 2], [6.5, 1.95], [8, 2.9], [9.4, 2.6])
    expect(p.row(2)).toBe('#########-')
    expect(p.row(1) + p.row(3)).toBe('.'.repeat(20))
  })

  it('follows the finger around a corner', () => {
    const p = play(stubLeft)
    p.slide([0.5, 2.5], [3.5, 2.5], [3.5, 5.5])
    expect(p.row(2)).toBe('####......')
    expect(trackSides(p.game.board, 2, 3)).toEqual(['S', 'W'])
    expect(p.row(5)).toBe('...-......')
  })

  it('starts from a ? tile', () => {
    const p = play()
    p.tap(4.5, 4.5)
    p.tap(4.5, 4.5, 100)
    p.slide([4.5, 4.5], [5.5, 4.5])
    expect(p.row(4)).toBe('....--....')
  })

  it('stops in front of an X and does not jump behind it', () => {
    const p = play(stubLeft)
    p.tap(3.5, 2.5)
    p.slide([0.5, 2.5], [6.5, 2.5], [6.5, 6.5])
    expect(p.row(2)).toBe('##-x......')
    expect([3, 4, 5, 6].map(p.row).join('')).toBe('.'.repeat(40))
  })

  it('goes on once the finger is back at the last cell', () => {
    const p = play(stubLeft)
    p.tap(3.5, 2.5)
    p.slide([0.5, 2.5], [5.5, 2.5], [2.5, 2.5], [2.5, 4.5])
    expect(p.row(2)).toBe('###x......')
    expect(p.row(4)).toBe('..-.......')
  })

  it('takes nothing away when sliding back', () => {
    const p = play(stubLeft)
    p.slide([0.5, 2.5], [5.5, 2.5], [3.5, 2.5])
    expect(p.row(2)).toBe('#####-....')
  })

  it('goes another way after sliding back past the turn', () => {
    const p = play(stubLeft)
    p.slide([0.5, 2.5], [5.5, 2.5], [3.5, 2.5], [3.5, 5.5])
    expect(trackSides(p.game.board, 2, 3)).toEqual(['S', 'W'])
    expect(p.row(2)).toBe('####--....')
    expect(p.kind(5, 3)).toBe('stub')
  })

  it('starts from any piece of the track, not only from its end', () => {
    const p = play((b) => [0, 1, 2, 3].forEach((c) => placePiece(b, 2, c, 'H')))
    p.slide([1.5, 2.5], [6.5, 2.5])
    expect(p.row(2)).toBe('######-...')
  })

  it('may cut corners on the way to the loose end', () => {
    // Down from (2,2), right along row 5, with the loose end in (5,6).
    const p = play((b) => {
      placePiece(b, 2, 2, 'V')
      placePiece(b, 3, 2, 'V')
      placePiece(b, 4, 2, 'V')
      placePiece(b, 5, 2, 'NE')
      for (const c of [3, 4, 5]) placePiece(b, 5, c, 'H')
    })
    p.slide([2.5, 2.5], [4.5, 4.5], [6.5, 5.5], [8.5, 5.5])
    expect(p.row(5)).toBe('..######-.')
    expect(p.row(3) + p.row(4)).toBe('..#.......' + '..#.......')
  })

  it('never takes back track that was there before the slide', () => {
    const p = play((b) => [0, 1, 2].forEach((c) => placePiece(b, 2, c, 'H')))
    p.slide([2.5, 2.5], [0.5, 2.5])
    p.slide([0.5, 2.5], [2.5, 2.5], [0.5, 2.5])
    expect(p.game.board).toBe(p.start)
  })
})

describe('changing connections', () => {
  /** A row laid by the player, from the fixed piece on the left. */
  const withRow = () => {
    const p = play(stubLeft)
    p.slide([0.5, 2.5], [6.5, 2.5])
    return p
  }

  it('gives a piece the shape of the slide through it', () => {
    const p = withRow()
    p.slide([2.5, 2.5], [3.5, 2.5], [3.5, 3.5])
    expect(trackSides(p.game.board, 2, 3)).toEqual(['E', 'W'])
    p.tap(3.5, 3.5)
    p.tap(3.5, 3.5, 100)
    p.slide([2.5, 2.5], [3.5, 2.5], [3.5, 3.5])
    expect(trackSides(p.game.board, 2, 3)).toEqual(['S', 'W'])
    // The rest of the row stays track, but loose.
    expect(p.row(2)).toBe('####-#-...')
    p.undo()
    expect(p.row(2)).toBe('######-...')
  })

  it('starting on a piece, it lets go of the shortest end', () => {
    const p = withRow()
    p.slide([5.5, 2.5], [5.5, 4.5])
    expect(trackSides(p.game.board, 2, 5)).toEqual(['S', 'W'])
    expect(p.kind(2, 6)).toBe('unknownTrack')
  })

  it('entering a piece from the side connects to it', () => {
    const p = withRow()
    p.tap(3.5, 0.5)
    p.tap(3.5, 0.5, 100)
    p.slide([3.5, 0.5], [3.5, 5.5])
    expect([0, 1, 2, 3, 4, 5].map((r) => p.kind(r, 3)).join(' ')).toBe('stub piece piece piece piece stub')
    expect(p.row(2)).toBe('##-#-#-...')
  })

  it('a double tap takes the connections of a cell away, except those of a given piece', () => {
    const p = withRow()
    p.tap(3.5, 2.5)
    expect(p.row(2)).toBe('######-...')
    p.tap(3.5, 2.5, 100)
    expect(p.row(2)).toBe('##-?-#-...')
    p.undo()
    expect(p.row(2)).toBe('######-...')
    p.tap(1.5, 2.5)
    p.tap(1.5, 2.5, 100)
    expect(p.row(2)).toBe('#--###-...')
  })

  it('never changes a given piece', () => {
    const p = play((b) => placePiece(b, 2, 4, 'H'))
    p.slide([4.5, 2.5], [4.5, 4.5])
    expect(trackSides(p.game.board, 2, 4)).toEqual(['E', 'W'])
    expect(p.kind(3, 4)).toBe('stub')
  })
})

describe('one swipe through complete pieces', () => {
  /** A loose end at the top right, a closed ring of four curves next to it, and the exit at the top left. */
  const withRing = () => {
    const p = play((b) => setEdge(b, 0, 3, 'N', EdgeState.Track))
    let b = cloneBoard(p.start)
    const link = (r: number, c: number, side: Side) => {
      b = connect(b, { r, c }, side, p.start)!
    }
    for (const [r, c] of [[0, 7], [0, 6], [0, 5], [0, 4], [1, 4], [1, 5]] as const) b = markTrack(b, { r, c }) ?? b
    link(0, 7, 'W')
    link(0, 5, 'W')
    link(0, 4, 'S')
    link(1, 4, 'E')
    link(1, 5, 'N')
    p.game.commit(b)
    const sides = (r: number, c: number) => trackSides(p.game.board, r, c).join('')
    expect([sides(0, 5), sides(1, 5), sides(1, 4), sides(0, 4)]).toEqual(['SW', 'NW', 'NE', 'ES'])
    return { ...p, ring: b, sides }
  }
  const joined = (p: ReturnType<typeof withRing>) =>
    [p.sides(0, 6), p.sides(0, 5), p.sides(1, 5), p.sides(1, 4), p.sides(0, 4)].join(' ')

  it.each([
    ['one piece before the loose end', 7.5],
    ['the loose end', 6.5],
  ])('opens a ring and takes it into the track, starting on %s', (_, x) => {
    // Through the middle of the cells, and with the finger too high, low, left or right.
    for (const [dx, dy] of [[0, 0], [0, -0.2], [0, 0.2], [-0.2, 0], [0.2, 0], [0.2, 0.2]] as const) {
      const p = withRing()
      const path: [number, number][] = [[x, 0.5], [5.5, 0.5], [5.5, 1.5], [4.5, 1.5], [4.5, 0.5], [3.5, 0.5]]
      p.slide(...path.map(([px, py]): [number, number] => [px + dx, py + dy]))
      expect(joined(p), `finger off by ${dx}, ${dy}`).toBe('EW ES NW NE SW')
      p.undo()
      expect(p.game.board).toBe(p.ring)
    }
  })

  it('changes nothing when the finger stops just inside a complete piece, or goes back', () => {
    const p = withRing()
    p.slide([7.5, 0.5], [5.8, 0.5])
    expect(p.game.board).toBe(p.ring)
    p.slide([7.5, 0.5], [5.8, 0.5], [5.8, 0.9], [6.5, 0.5], [7.5, 0.5])
    expect(p.game.board).toBe(p.ring)
  })

  it('leaves a complete piece alone when the finger goes on from there into a cell without track', () => {
    const p = play((b) => placePiece(b, 2, 8, 'H'))
    const at = (r: number, c: number) => ({ r, c })
    let b = [at(5, 6), at(5, 5), at(4, 5), at(5, 4)].reduce((b, cell) => markTrack(b, cell) ?? b, cloneBoard(p.start))
    b = connect(connect(b, at(5, 5), 'N', p.start)!, at(5, 5), 'W', p.start)!
    p.game.commit(b)
    p.slide([6.5, 5.5], [5.8, 5.5], [5.8, 6.2])
    expect(trackSides(p.game.board, 5, 5)).toEqual(['N', 'W'])
    expect(p.kind(6, 5)).toBe('empty')
  })
})

describe('a complete piece in the way', () => {
  it('is passed over, and the track goes on behind it with a ?', () => {
    const p = play((b) => {
      placePiece(b, 2, 0, 'H')
      placePiece(b, 2, 3, 'V')
      placePiece(b, 2, 4, 'V')
    })
    p.slide([1.5, 2.5], [4.5, 2.5])
    expect(p.row(2)).toBe('##-##.....')
    p.slide([2.5, 2.5], [5.5, 2.5])
    expect(p.row(2)).toBe('##-##?....')
    p.slide([5.5, 2.5], [7.5, 2.5])
    expect(p.row(2)).toBe('##-##-#-..')
  })

  it('stops the slide when there is an X behind it, or when the finger turns', () => {
    const p = play((b) => {
      placePiece(b, 2, 0, 'H')
      placePiece(b, 2, 3, 'V')
    })
    p.slide([1.5, 2.5], [3.5, 2.5], [3.5, 5.5])
    expect(p.row(2)).toBe('##-#......')
    p.tap(4.5, 2.5)
    p.slide([2.5, 2.5], [7.5, 2.5])
    expect(p.row(2)).toBe('##-#x.....')
  })

  it('ignores a finger that stops half a cell past a loose end it joined', () => {
    const p = play((b) => {
      placePiece(b, 2, 0, 'H')
      placePiece(b, 2, 4, 'SW')
    })
    p.slide([1.5, 2.5], [5.4, 2.5])
    expect(p.row(2)).toBe('#####.....')
  })

  it('also works when the slide starts on a complete piece', () => {
    const p = play((b) => placePiece(b, 2, 4, 'H'))
    p.slide([4.5, 2.5], [4.5, 5.5])
    expect(p.kind(3, 4) + p.kind(4, 4) + p.kind(5, 4)).toBe('stubpiecestub')
  })
})

describe('X slides', () => {
  it('crosses out a whole row, skipping track, as one undo', () => {
    const p = play((b) => placePiece(b, 6, 4, 'V'))
    p.slide([0.5, 6.5], [9.5, 6.5])
    expect(p.row(6)).toBe('xxxx#xxxxx')
    p.undo()
    expect(p.game.board).toBe(p.start)
  })

  it('clears X when it goes from an empty cell onto an X, as one undo', () => {
    const p = play((b) => placePiece(b, 6, 4, 'V'))
    p.slide([1.5, 6.5], [9.5, 6.5])
    const crossed = p.game.board
    expect(p.row(6)).toBe('.xxx#xxxxx')
    p.slide([0.5, 6.5], [7.5, 6.5])
    expect(p.row(6)).toBe('....#...xx')
    p.undo()
    expect(p.game.board).toBe(crossed)
  })

  it('skips X that are already there once it has started adding', () => {
    const p = play()
    p.tap(3.5, 6.5)
    p.slide([0.5, 6.5], [5.5, 6.5])
    expect(p.row(6)).toBe('xxxxxx....')
  })

  it('decides behind the track if it starts next to it', () => {
    const p = play((b) => placePiece(b, 6, 1, 'V'))
    p.tap(2.5, 6.5)
    p.slide([0.5, 6.5], [1.5, 6.5])
    expect(p.row(6)).toBe('.#x.......')
    p.slide([0.5, 6.5], [3.5, 6.5])
    expect(p.row(6)).toBe('.#........')
    p.slide([0.5, 6.5], [3.5, 6.5])
    expect(p.row(6)).toBe('x#xx......')
  })

  it('keeps clearing once it has cleared an X, also after turning around', () => {
    const p = play()
    p.tap(2.5, 6.5)
    p.slide([1.5, 6.5], [2.5, 6.5], [1.5, 6.5], [0.5, 6.5])
    expect(p.row(6)).toBe('..........')
  })

  it('starting on an X clears every X on the way, also that first one, as one undo', () => {
    const p = play((b) => placePiece(b, 6, 4, 'V'))
    p.slide([0.5, 6.5], [6.5, 6.5])
    const crossed = p.game.board
    expect(p.row(6)).toBe('xxxx#xx...')
    p.slide([1.5, 6.5], [9.5, 6.5])
    expect(p.row(6)).toBe('x...#.....')
    p.undo()
    expect(p.game.board).toBe(crossed)
  })

  it('starting on a single X never adds any', () => {
    const p = play()
    p.tap(0.5, 6.5)
    p.slide([0.5, 6.5], [3.5, 6.5])
    expect(p.row(6)).toBe('..........')
  })
})

describe('two fingers', () => {
  it('ignores movement in the first moments, until it is sure this is no pinch', () => {
    const p = play()
    p.touch.down({ x: 0.5, y: 0.5 }, 0)
    p.touch.move({ x: 1.6, y: 0.5 }, 30)
    expect(p.game.view().board).toBe(p.start)
    p.touch.up(40)
    expect(p.row(0)).toBe('xx........')
  })

  it('takes back a slide that was really the start of a pinch', () => {
    const p = play()
    p.touch.down({ x: 0.5, y: 0.5 }, 0)
    p.touch.move({ x: 1.6, y: 0.5 }, 100)
    expect(cellView(p.game.view().board, 0, 1).kind).toBe('x')
    p.touch.pinch()
    p.touch.up(100)
    expect(p.game.view()).toMatchObject({ board: p.start, canUndo: false })
  })

  it('keeps a long slide when another finger touches by accident', () => {
    const p = play()
    p.touch.down({ x: 0.5, y: 0.5 }, 0)
    p.touch.move({ x: 7.5, y: 0.5 }, 100)
    p.touch.pinch()
    expect(p.row(0)).toBe('xxxxxxxx..')
  })
})
