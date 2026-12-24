/**
 * Draws the app icon and the launch screens into /public: `node tools/icons.cjs`.
 * Only needed after changing the drawing or launch.json; it needs Playwright, which is not part of the project.
 */
const { chromium } = require('playwright')
const { mkdirSync, writeFileSync } = require('node:fs')
const { join } = require('node:path')
const { colors, iphones } = require('./launch.json')

const out = join(__dirname, '../public')

/** The middle of the track: one line that draws a capital B, from the waist round both bowls and back. */
const STEM = 322
const [TOP, WAIST, BOTTOM] = [182, 498, 842]
const CORNER = 96
const [upper, lower] = [(WAIST - TOP) / 2, (BOTTOM - WAIST) / 2]
const ROUTE = [
  { line: [470, WAIST, 572, WAIST] },
  { arc: [572, WAIST + lower, lower, -90, 90] },
  { line: [572, BOTTOM, STEM + CORNER, BOTTOM] },
  { arc: [STEM + CORNER, BOTTOM - CORNER, CORNER, 90, 180] },
  { line: [STEM, BOTTOM - CORNER, STEM, TOP + CORNER] },
  { arc: [STEM + CORNER, TOP + CORNER, CORNER, 180, 270] },
  { line: [STEM + CORNER, TOP, 556, TOP] },
  { arc: [556, TOP + upper, upper, -90, 90] },
  { line: [556, WAIST, 470, WAIST] },
]
const TRACK = { gauge: 92, rail: 34, tie: [186, 46], every: 97 }
/** Moves the B to the middle, and keeps it inside the circle that Android may cut out. */
const PLACE = 'translate(512 512) scale(0.92) translate(-533 -512)'

/** The route as points, about 6 units apart. */
function points() {
  const list = ROUTE.flatMap(({ line, arc }) => {
    const length = line ? Math.hypot(line[2] - line[0], line[3] - line[1]) : (arc[2] * Math.abs(arc[4] - arc[3]) * Math.PI) / 180
    const steps = Math.ceil(length / 6)
    return Array.from({ length: steps + 1 }, (_, i) => {
      const t = i / steps
      if (line) return [line[0] + (line[2] - line[0]) * t, line[1] + (line[3] - line[1]) * t]
      const angle = ((arc[3] + (arc[4] - arc[3]) * t) * Math.PI) / 180
      return [arc[0] + arc[2] * Math.cos(angle), arc[1] + arc[2] * Math.sin(angle)]
    })
  })
  return list.filter(([x, y], i) => i === 0 || Math.hypot(x - list[i - 1][0], y - list[i - 1][1]) > 0.5)
}

/** The app icon. Phones round the corners off themselves. */
function drawing({ size = 1024, round = 0 } = {}) {
  const at = points()
  const across = at.map((_, i) => {
    const [a, b] = [at[Math.max(0, i - 1)], at[Math.min(at.length - 1, i + 1)]]
    const length = Math.hypot(b[0] - a[0], b[1] - a[1])
    return [(b[1] - a[1]) / length, (a[0] - b[0]) / length]
  })
  const rail = (o) => `<path d="M${at.map(([x, y], i) => `${(x + across[i][0] * o).toFixed(1)} ${(y + across[i][1] * o).toFixed(1)}`).join('L')}"/>`
  const far = [0]
  for (let i = 1; i < at.length; i++) far.push(far[i - 1] + Math.hypot(at[i][0] - at[i - 1][0], at[i][1] - at[i - 1][1]))
  const [long, wide] = TRACK.tie
  const count = Math.round(far.at(-1) / TRACK.every)
  const ties = Array.from({ length: count }, (_, k) => {
    const i = far.findIndex((d) => d >= ((k + 0.5) * far.at(-1)) / count)
    const turn = (Math.atan2(across[i][1], across[i][0]) * 180) / Math.PI
    return `<rect x="${-long / 2}" y="${-wide / 2}" width="${long}" height="${wide}" rx="10" transform="translate(${at[i].map((v) => v.toFixed(1)).join(' ')}) rotate(${turn.toFixed(1)})"/>`
  })
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="${size}" height="${size}">
  <rect width="1024" height="1024" rx="${round}" fill="${colors.dark}"/>
  <g transform="${PLACE}">
    <g fill="#d9964f">${ties.join('')}</g>
    <g fill="none" stroke="#eef0f6" stroke-width="${TRACK.rail}" stroke-linecap="round" stroke-linejoin="round">${rail(-TRACK.gauge / 2)}${rail(TRACK.gauge / 2)}</g>
  </g>
</svg>
`
}

async function main() {
  mkdirSync(join(out, 'launch'), { recursive: true })
  writeFileSync(join(out, 'favicon.svg'), drawing({ round: 230 }).replace(/ width="1024" height="1024">\n/, '>\n'))
  const browser = await chromium.launch()
  const save = async (file, width, height, scale, body) => {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale })
    await page.setContent(`<body style="margin:0;height:100vh;display:grid;place-items:center;${body}`)
    await page.screenshot({ path: join(out, file) })
    await page.close()
  }
  for (const [file, size] of [['apple-touch-icon', 180], ['icon-192', 192], ['icon-512', 512]]) await save(`${file}.png`, size, size, 1, `">${drawing({ size })}`)
  for (const [w, h, scale] of iphones) {
    for (const theme of ['light', 'dark']) {
      await save(`launch/${w}x${h}@${scale}-${theme}.png`, w, h, scale, `background:${colors[theme]}">${drawing({ size: 112, round: 230 })}`)
    }
  }
  await browser.close()
}

main()
