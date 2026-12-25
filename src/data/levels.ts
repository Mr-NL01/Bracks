import type { Level } from '../engine/level'
import { packedId, unpackLevel } from '../engine/packed'
import raw from './levels.json'
import packed from './packs.json'
import { DIFFICULTIES, SQUARE, TALL } from './sizePacks'

/** The Journey: the first 100 levels of the game, in order (SPEC §6.1). Made by `npm run levels`. */
export const LEVELS = raw as Level[]

/** Levels come in pages of 5 × 5 tiles (SPEC §6.3). On a page they open one by one. */
export const PAGE_SIZE = 25

/** A pack of 100 levels: the Journey, or one board size. */
export interface Pack {
  /** Used in addresses: "journey" or "10x12". */
  key: string
  name: string
  group: 'Journey' | 'Square' | 'Tall'
  /** The names of the pages. */
  pages: string[]
  ids: string[]
  /** Only for a pack with one board size. */
  size?: [number, number]
}

/** Where a level is in the game; numbers start at 1. */
export interface Place {
  pack: Pack
  number: number
}

const sizePack =
  (group: Pack['group']) =>
  ([w, h]: [number, number]): Pack => {
    const key = `${w}x${h}`
    const lines = (packed as Record<string, string[]>)[key]!
    return { key, name: `${w}×${h}`, group, pages: DIFFICULTIES, ids: lines.map((line) => packedId(key, line)), size: [w, h] }
  }

export const JOURNEY: Pack = {
  key: 'journey',
  name: 'Journey',
  group: 'Journey',
  pages: ['Meadow', 'Valley', 'Harbour', 'Night'],
  ids: LEVELS.map((l) => l.id),
}

/** All packs, in the order of the level menu. */
export const PACKS: Pack[] = [JOURNEY, ...SQUARE.map(sizePack('Square')), ...TALL.map(sizePack('Tall'))]

export const LEVEL_COUNT = PACKS.reduce((sum, p) => sum + p.ids.length, 0)

const places = new Map(PACKS.flatMap((pack) => pack.ids.map((id, i): [string, Place] => [id, { pack, number: i + 1 }])))

/** Undefined for a level that is in no pack, such as an endless one. */
export const placeOf = (id: string): Place | undefined => places.get(id)

export const idAt = ({ pack, number }: Place): string | undefined => pack.ids[number - 1]

const unpacked = new Map<string, Level>()

/** The level itself; always the same object for the same place. */
export function levelAt({ pack, number }: Place): Level {
  if (!pack.size) return LEVELS[number - 1]!
  const id = pack.ids[number - 1]!
  let level = unpacked.get(id)
  if (!level) {
    level = unpackLevel(...pack.size, (packed as Record<string, string[]>)[pack.key]![number - 1]!)
    unpacked.set(id, level)
  }
  return level
}

export function sizeAt({ pack, number }: Place): [number, number] {
  const { w, h } = pack.size ? { w: pack.size[0], h: pack.size[1] } : LEVELS[number - 1]!
  return [w, h]
}

/** The page of a level number, from 0. */
export const pageOf = (number: number): number => Math.floor((number - 1) / PAGE_SIZE)

/** The level numbers on a page. */
export const numbersOn = (page: number): number[] => Array.from({ length: PAGE_SIZE }, (_, i) => page * PAGE_SIZE + i + 1)

/** Colour 1 to 4 of theme.css: every page of the Journey has its own. */
export const colourOf = (pack: Pack, page: number): number => ({ Journey: page + 1, Square: 2, Tall: 4 })[pack.group]

export const addressOf = ({ pack, number }: Place): string => (pack === JOURNEY ? `/level/${number}` : `/level/${pack.key}/${number}`)
