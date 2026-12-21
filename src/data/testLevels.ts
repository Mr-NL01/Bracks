import { levelFromPath, type Level } from '../engine/level'

/**
 * Three hand-made test levels (PLAN step 2), one per size the game uses.
 * Routes are drawn as moves from the entrance: N/E/S/W, one letter per step.
 * They are not checked for uniqueness yet; that comes with the solver in step 3.
 */
export const TEST_LEVELS: Level[] = [
  levelFromPath({
    id: 'test-8x8',
    w: 8,
    h: 8,
    entry: { r: 5, c: 0, side: 'W' },
    moves: 'ENNEESSSEENNNNWWNWWNEEEEESSSSSSSE',
    exitSide: 'E',
    givenCells: [
      [3, 3],
      [0, 4],
      [6, 5],
    ],
  }),
  levelFromPath({
    id: 'test-10x12',
    w: 10,
    h: 12,
    entry: { r: 0, c: 2, side: 'N' },
    moves: 'SSWWSSEEENNNEEESSWSSSWWWSSWSSEENEENEENNNEESSSSSWWS',
    exitSide: 'S',
    givenCells: [
      [4, 2],
      [1, 5],
      [9, 4],
      [5, 9],
    ],
  }),
  levelFromPath({
    id: 'test-12x16',
    w: 12,
    h: 16,
    entry: { r: 1, c: 0, side: 'W' },
    moves: 'EEESSWWSSSEEENNNNEENNEEESSESSSWWWSSSWWWWSSWWSSSEEENNEESSSEENNNNEESSSSES',
    exitSide: 'S',
    givenCells: [
      [3, 3],
      [0, 8],
      [5, 8],
      [10, 2],
      [12, 6],
      [13, 10],
    ],
  }),
]
