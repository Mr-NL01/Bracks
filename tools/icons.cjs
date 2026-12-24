/**
 * Draws the app icon and the launch screens into /public: `node tools/icons.cjs`.
 * Only needed after changing the drawing or launch.json; it needs Playwright, which is not part of the project.
 */
const { chromium } = require('playwright')
const { mkdirSync, writeFileSync } = require('node:fs')
const { join } = require('node:path')
const { colors, iphones } = require('./launch.json')

const out = join(__dirname, '../public')

/** One corner of track, from the bottom to the right. Phones round the corners off themselves. */
function drawing({ size = 1024, round = 0 } = {}) {
  const at = 400 // the middle of the track
  const turn = 640 // the middle of the corner
  const r = turn - at
  const ties = [
    ...[1010, 880, 750].map((y) => [at, y, 0]),
    ...[15, 45, 75].map((a) => [turn - r * Math.cos((a * Math.PI) / 180), turn - r * Math.sin((a * Math.PI) / 180), a]),
    ...[750, 880, 1010].map((x) => [x, at, 90]),
  ]
  const tie = ([x, y, a]) => `<rect x="-172" y="-33" width="344" height="66" rx="14" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${a})"/>`
  const rail = (o) => `<path d="M${at + o} 1100V${turn}A${r - o} ${r - o} 0 0 1 ${turn} ${at + o}H1100"/>`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="${size}" height="${size}">
  <defs><clipPath id="c"><rect width="1024" height="1024" rx="${round}"/></clipPath></defs>
  <g clip-path="url(#c)">
    <rect width="1024" height="1024" fill="#c65d12"/>
    <g fill="#7a3503">${ties.map(tie).join('')}</g>
    <g fill="none" stroke="#fffaf2" stroke-width="54">${rail(-94)}${rail(94)}</g>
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
