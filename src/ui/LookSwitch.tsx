import { setLook, useLook } from './look'

const LOOKS = [
  { look: 'wood', name: 'Warm wood' },
  { look: 'modern', name: 'Clean modern' },
] as const

/** Switches between the two styles, to compare them on the phone (PLAN step 9). */
export function LookSwitch() {
  const current = useLook()
  return (
    <div className="segmented look-switch" role="group" aria-label="Style">
      {LOOKS.map(({ look, name }) => (
        <button key={look} type="button" aria-pressed={look === current} onClick={() => setLook(look)}>
          {name}
        </button>
      ))}
    </div>
  )
}
