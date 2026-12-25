import app from './app.css?raw'
import css from './theme.css?raw'
import { describe, expect, it } from 'vitest'
import html from '../../index.html?raw'

type Theme = 'light' | 'dark'

/** All `--name: light-dark(#light, #dark)` in the block of a selector. */
function tokens(selector: string, theme: Theme): Record<string, string> {
  const block = css.slice(css.indexOf(`\n${selector} {`)).split('\n}')[0]!
  const found = [...block.matchAll(/--([\w-]+): light-dark\((#\w{6}), (#\w{6})\)/g)]
  return Object.fromEntries(found.map(([, name, light, dark]) => [name!, theme === 'light' ? light! : dark!]))
}

/** Contrast between two colours, from 1 (the same) to 21 (black on white), as in WCAG. */
function contrast(a: string, b: string): number {
  const light = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const v = parseInt(hex.slice(i, i + 2), 16) / 255
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
    }) as [number, number, number]
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl
  }
  const [x, y] = [light(a), light(b)].sort((p, q) => q - p) as [number, number]
  return (x + 0.05) / (y + 0.05)
}

/** What has to be readable on what, and how well: 4.5 for text, 3 for shapes. */
const PAIRS: [string, string, number][] = [
  ['text', 'bg', 4.5],
  ['text', 'surface', 4.5],
  ['text', 'unknown', 4.5],
  ['text-muted', 'bg', 4.5],
  ['text-muted', 'surface', 4.5],
  ['success-text', 'bg', 4.5],
  ['mistake-text', 'bg', 4.5],
  ['mistake-text', 'surface', 4.5],
  ['on-pack', 'pack', 4.5],
  ['pack', 'bg', 3],
  ...[1, 2, 3, 4, 5, 6].map((i): [string, string, number] => [`combo-${i}`, 'bg', 4.5]),
  ['pack', 'surface', 3],
  ['flame', 'surface', 4.5],
  ['pack', 'cell', 3],
  ['pack', 'border', 3],
  ['rail', 'cell', 3],
  ['rail', 'given', 3],
  ['mistake', 'bg', 3],
]

describe.each(['light', 'dark'] as const)('in %s', (theme) => {
  it.each([1, 2, 3, 4])('is readable with the colour of pack %i', (pack) => {
    const t = { ...tokens(':root', theme), ...(pack > 1 && tokens(`[data-pack='${pack}']`, theme)) }
    const bad = PAIRS.map(([on, under, min]) => [`${on} on ${under}`, contrast(t[on]!, t[under]!), min] as const)
      .filter(([, ratio, min]) => ratio < min)
      .map(([name, ratio, min]) => `${name}: ${ratio.toFixed(2)} < ${min}`)
    expect(bad).toEqual([])
  })

  it('gives the status bar of the phone the colour of the background', () => {
    const page = new DOMParser().parseFromString(html, 'text/html')
    const bar = page.querySelector(`meta[name="theme-color"][media*="${theme}"]`)
    expect(bar?.getAttribute('content')).toBe(tokens(':root', theme).bg)
  })
})

it('keeps the bottom of every screen free, also from the badge of Netlify', () => {
  // Only `--bottom` knows what is there; everything else uses it.
  expect(app.split('env(safe-area-inset-bottom)')).toHaveLength(2)
  expect(app).toMatch(/:root:has\(#nl-badge-frame\) \{\s*--bottom: \d+px/)
})

it('has a name, a line and a picture for messages with the address', () => {
  for (const name of ['title', 'description', 'image', 'url']) expect(html).toMatch(new RegExp(`<meta property="og:${name}" content="[^"]+"`))
})
