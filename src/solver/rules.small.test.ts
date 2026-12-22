import { describe } from 'vitest'
import { checkGenerated } from './checkGenerated'

describe('rule solver is right on small generated levels', () => {
  const seeds = Array.from({ length: 15 }, (_, i) => i + 1)
  checkGenerated(8, 8, seeds, [1, 2, 3, 4])
  checkGenerated(10, 12, seeds.slice(0, 5), [1, 2, 3, 4])
})
