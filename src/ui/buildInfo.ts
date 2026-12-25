export interface BuildInfo {
  version: string
  commit: string
  pr: string | null
  context: string
  builtAt: string
}

/** One-line label such as "PR #2 · a1b2c3d" or "main · a1b2c3d". */
export function buildLabel(info: BuildInfo): string {
  const where = info.pr ? `PR #${info.pr}` : info.context === 'production' ? 'main' : info.context
  return `${where} · ${info.commit}`
}

/** The game that everyone plays, as opposed to a preview or a version on a computer. */
export const isReleased = (info: BuildInfo): boolean => info.context === 'production'

/** Build date in a fixed, readable format: "21 Dec 2026, 14:03" (UTC). */
export function buildDate(info: BuildInfo): string {
  const d = new Date(info.builtAt)
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getUTCDate()} ${months[d.getUTCMonth()]} ${d.getUTCFullYear()}, ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} UTC`
}
