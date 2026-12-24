import { expect, it } from 'vitest'
import html from '../../index.html?raw'
import manifestText from '../../public/manifest.webmanifest?raw'
import launch from '../../tools/launch.json'
import css from './theme.css?raw'

const manifest = JSON.parse(manifestText) as { background_color: string; theme_color: string; display: string; icons: { src: string }[] }
const files = Object.keys(import.meta.glob('../../public/**/*.png', { query: '?url' })).map((f) => f.replace('../../public', ''))
const [, light, dark] = /--bg: light-dark\((#\w+), (#\w+)\)/.exec(css)!

it('opens like an app, in the colours of the game', () => {
  expect(manifest).toMatchObject({ display: 'standalone', background_color: light, theme_color: light })
  expect(launch.colors).toEqual({ light, dark })
})

it('has every icon and launch screen it mentions', () => {
  const icon = /rel="apple-touch-icon"[^>]* href="([^"]+)"/.exec(html)![1]!
  const screens = launch.iphones.flatMap(([w, h, scale]) => ['light', 'dark'].map((theme) => `/launch/${w}x${h}@${scale}-${theme}.png`))
  const wanted = [icon, ...manifest.icons.map((i) => i.src), ...screens]
  expect(wanted.filter((f) => !files.includes(f))).toEqual([])
})
