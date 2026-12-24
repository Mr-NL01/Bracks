import { crossStrokes } from './geometry'
import type { Level } from '../engine/level'
import type { Hint } from '../solver/hint'

/** Points out a hint or a step of the tutorial (SPEC §5), in cell units: what it is about stays bright, the rest gets darker. */
export function HintLayer({ level, hint }: { level: Level; hint: Pick<Hint, 'line' | 'cut' | 'focus' | 'cells' | 'empty'> }) {
  const { w, h } = level
  const { line, cut, focus, cells, empty } = hint
  const bright = (r: number, c: number) =>
    [...cells, ...(focus ? [focus] : [])].some((cell) => cell.r === r && cell.c === c) ||
    (line && (line.kind === 'row' ? r : c) === line.index) ||
    (cut && [cut.index - 1, cut.index].includes(cut.kind === 'row' ? r : c))
  let dark = ''
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) if (!bright(r, c)) dark += `M${c} ${r}h1v1h-1z`
  return (
    <g className="hint-layer" data-testid="hint">
      <path className="hint-dark" d={dark} />
      {empty.map(({ r, c }) => (
        <path key={`${r},${c}`} className="hint-empty" d={crossStrokes(r, c).join('')} />
      ))}
      {cells.map(({ r, c }) => (
        <rect key={`${r},${c}`} className="hint-cell" x={c + 0.025} y={r + 0.025} width={0.95} height={0.95} rx={0.12} />
      ))}
      {cut && <path className="hint-cut" d={cut.kind === 'row' ? `M0 ${cut.index}H${w}` : `M${cut.index} 0V${h}`} />}
      {focus && <rect className="hint-focus" x={focus.c + 0.05} y={focus.r + 0.05} width={0.9} height={0.9} rx={0.12} />}
    </g>
  )
}
