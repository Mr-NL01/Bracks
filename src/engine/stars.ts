/** Stars for a solved level (SPEC §4.6). */
export function starsFor(result: { mistakes: number; hints: number; keptGoing: boolean }): 1 | 2 | 3 {
  const slips = result.mistakes + result.hints
  if (result.keptGoing || slips > 1) return 1
  return slips === 0 ? 3 : 2
}
