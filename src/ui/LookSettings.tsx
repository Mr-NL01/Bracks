import { reducedMotion } from './reducedMotion'
import { THEMES, changeSettings, useSave } from './save'

/** Light, dark, or like the phone. */
export function ThemeChoice() {
  const { theme } = useSave().settings
  return (
    <div className="segmented" role="group" aria-label="Dark mode">
      {THEMES.map((option) => (
        <button key={option} type="button" aria-pressed={option === theme} onClick={() => changeSettings({ theme: option })}>
          {option[0]!.toUpperCase() + option.slice(1)}
        </button>
      ))}
    </div>
  )
}

/** Follows the phone until the player chooses. */
export function MotionSwitch() {
  useSave()
  const reduced = reducedMotion()
  return (
    <button type="button" className="switch" role="switch" aria-checked={reduced} onClick={() => changeSettings({ motion: reduced ? 'full' : 'less' })}>
      Reduced motion
      <i />
    </button>
  )
}
