import { getSave } from './save'

const phone = () => window.matchMedia?.('(prefers-reduced-motion: reduce)')

/** Does the phone ask for less movement? */
export const phoneReducesMotion = (): boolean => phone()?.matches ?? false

/** Less movement: chosen in the settings, or asked for by the phone. In CSS: `[data-motion='less']`. */
export function reducedMotion(): boolean {
  const { motion } = getSave().settings
  return motion === 'less' || (motion === 'auto' && phoneReducesMotion())
}
