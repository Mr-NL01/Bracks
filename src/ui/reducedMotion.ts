/** Does the phone ask for less movement? In CSS, use the media query itself. */
export const reducedMotion = (): boolean => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
