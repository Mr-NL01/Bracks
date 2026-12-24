import { reducedMotion } from './reducedMotion'
import { getSave, subscribeSave } from './save'

/** Puts the theme and the amount of movement on the page, where the CSS finds them. */
function apply(): void {
  const { theme } = getSave().settings
  const page = document.documentElement.dataset
  if (theme === 'auto') delete page.theme
  else page.theme = theme
  if (reducedMotion()) page.motion = 'less'
  else delete page.motion
  // The bar at the top of the phone has a colour for each theme; a fixed theme always uses its own.
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => {
    const its = (meta.dataset.theme ??= meta.getAttribute('media')?.includes('dark') ? 'dark' : 'light')
    meta.setAttribute('media', theme === 'auto' ? `(prefers-color-scheme: ${its})` : theme === its ? 'all' : 'not all')
  })
}

/** Follows the settings and the phone from now on. Returns how to stop. */
export function followAppearance(): () => void {
  apply()
  const phone = window.matchMedia?.('(prefers-reduced-motion: reduce)')
  phone?.addEventListener('change', apply)
  const stop = subscribeSave(apply)
  return () => {
    stop()
    phone?.removeEventListener('change', apply)
  }
}
