import { getSave } from './save'

const phone = () => window.matchMedia?.('(prefers-reduced-motion: reduce)')

const phoneReducesMotion = (): boolean => phone()?.matches ?? false

/** Less movement: chosen in the settings, and until then what the phone asks for. In CSS: `[data-motion='less']`. */
export function reducedMotion(): boolean {
  const { motion } = getSave().settings
  return motion === 'less' || (motion === 'auto' && phoneReducesMotion())
}
