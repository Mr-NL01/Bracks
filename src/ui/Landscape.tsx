import type { ReactNode } from 'react'

/**
 * A quiet landscape in the free space above the board, in the colour of the pack (SPEC §9.1): one for each
 * part of the Journey, and the same four for Easy to Expert. Drawn 402 units wide, like an iPhone.
 */

/** Rolling ground: `y` is its height, `a` how high the waves are and `f` how long. */
function hills(y: number, a: number, f: number, start: number): string {
  let d = 'M0 130'
  for (let x = 0; x <= 402; x += 6) d += `L${x} ${(y - a * Math.sin(x / f + start) - a * 0.4 * Math.sin((x / f) * 2.2 + start * 2)).toFixed(1)}`
  return `${d}L402 130Z`
}

const Tree = ({ x, y }: { x: number; y: number }) => <path d={`M${x} ${y - 24}l7 14h-3l5 10h-18l5-10h-3z`} opacity={0.42} />
const Star = ({ x, y, r }: { x: number; y: number; r: number }) => <circle cx={x} cy={y} r={r} opacity={0.7} />
const Cloud = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <path d="M0 14a7 7 0 0 1 3-13.5a11 11 0 0 1 20-3a9 9 0 0 1 14 7a5 5 0 0 1 0 9.5z" transform={`translate(${x} ${y}) scale(${s})`} opacity={0.2} />
)

/** A bridge on arches: its deck at `y`, from edge to edge. */
function Viaduct({ y }: { y: number }) {
  const width = 402 / 9
  let d = `M0 ${y}H402V130H0Z`
  for (let i = 0; i < 9; i++) d += `M${(i * width + 5).toFixed(1)} 130V${y + 26}a${(width / 2 - 5).toFixed(1)} 17 0 0 1 ${(width - 10).toFixed(1)} 0V130Z`
  return <path d={d} fillRule="evenodd" opacity={0.34} />
}

/** What stands on the ground, and what is in the sky. */
const SCENES: { land: ReactNode; sky: ReactNode }[] = [
  {
    // Meadow, Easy
    land: (
      <>
        <path d={hills(74, 13, 58, 0.4)} opacity={0.16} />
        <path d={hills(92, 11, 44, 2.2)} opacity={0.24} />
        <Tree x={62} y={75} />
        <Tree x={77} y={72} />
        <Tree x={92} y={77} />
        <Tree x={236} y={87} />
        <Tree x={252} y={84} />
      </>
    ),
    sky: <circle cx={318} cy={30} r={17} opacity={0.38} />,
  },
  {
    // Valley, Medium
    land: (
      <>
        <path d="M0 130V74L46 40L84 72L120 52L170 92H238L284 56L318 78L360 36L402 70V130Z" opacity={0.15} />
        <Viaduct y={72} />
        <path d={hills(112, 7, 50, 1.2)} opacity={0.2} />
      </>
    ),
    sky: (
      <>
        <Cloud x={150} y={22} />
        <Cloud x={248} y={12} s={0.75} />
      </>
    ),
  },
  {
    // Harbour, Hard
    land: (
      <>
        {/* A lighthouse on its rock */}
        <path d="M318 130C322 96 340 88 356 88S392 98 402 112V130Z" opacity={0.3} />
        <path d="M348 89l3-40h12l3 40zM349 46h16v3h-16zM352 38h10v8h-10zM351 38l6-7l6 7z" opacity={0.42} />
        <path d="M350 40L262 26V54Z" opacity={0.12} />
        {/* Two cranes */}
        <path d="M44 94L52 50H56L64 94H60L54 62L48 94ZM30 48H98V52H30ZM54 38L96 48H30ZM86 52h2v18h-2z" opacity={0.3} />
        <path d="M108 94L114 62H118L124 94H121L116 72L111 94ZM98 60H146V63H98ZM116 53L144 60H98ZM136 63h1.5v12h-1.5z" opacity={0.22} />
        {/* A sailing boat */}
        <path d="M206 92V58L228 88H206ZM202 88V66L188 88ZM184 92H232L226 100H192Z" opacity={0.38} />
        <path d={hills(96, 2.6, 9, 0)} opacity={0.18} />
        <path d={hills(107, 3, 12, 2)} opacity={0.2} />
      </>
    ),
    sky: (
      <>
        <Cloud x={130} y={14} s={0.8} />
        <path d="M232 18q5-5 9 0q4-5 9 0M256 28q4-4 7 0q3-4 7 0" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" opacity={0.45} />
      </>
    ),
  },
  {
    // Night, Expert
    land: (
      <>
        <path d="M0 130V88L44 52L78 84L128 40L176 92L214 66L258 98L312 58L356 92L402 70V130Z" opacity={0.16} />
        <path d={hills(98, 9, 40, 1)} opacity={0.24} />
      </>
    ),
    sky: (
      <>
        <path d="M322 14a17 17 0 1 0 14 27a14 14 0 1 1-14-27z" opacity={0.55} />
        <Star x={40} y={26} r={1.2} />
        <Star x={88} y={10} r={1.7} />
        <Star x={134} y={34} r={2.2} />
        <Star x={182} y={14} r={1.2} />
        <Star x={228} y={30} r={1.7} />
        <Star x={268} y={8} r={2.2} />
        <Star x={372} y={20} r={1.2} />
        <Star x={20} y={48} r={1.7} />
        <Star x={290} y={44} r={1.4} />
      </>
    ),
  },
]

/** The same landscape in a small picture. */
export function Scenery({ scene }: { scene: number }) {
  const { land, sky } = SCENES[scene - 1]!
  return (
    <svg className="scenery" viewBox="0 0 402 130">
      {sky}
      {land}
    </svg>
  )
}

/** `sky`: there is room for the sun, the moon or the clouds. */
export function Landscape({ scene, sky, hidden }: { scene: number; sky: boolean; hidden: boolean }) {
  const { land, sky: above } = SCENES[scene - 1] ?? SCENES[0]!
  return (
    <div className={hidden ? 'landscape hidden' : 'landscape'} aria-hidden="true" data-scene={scene}>
      {sky && (
        <svg className="sky" viewBox="0 0 402 60">
          {above}
        </svg>
      )}
      <svg className="land" viewBox="0 0 402 130">
        {land}
      </svg>
    </div>
  )
}
