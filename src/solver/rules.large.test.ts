import { describe } from 'vitest'
import { checkGenerated } from './checkGenerated'

describe('rule solver is right on the largest levels', () => {
  checkGenerated(12, 16, [1, 2], [1, 2, 3, 4])
})
