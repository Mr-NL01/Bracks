import { describe, expect, it } from 'vitest'
import { buildDate, buildLabel } from './buildInfo'

const base = { version: '1.2.3', commit: 'a1b2c3d', pr: null, context: 'production', builtAt: '2026-12-21T14:03:00Z' }

describe('buildLabel', () => {
  it('shows the PR number for deploy previews', () => {
    expect(buildLabel({ ...base, pr: '2', context: 'deploy-preview' })).toBe('PR #2 · a1b2c3d')
  })
  it('shows main for production builds', () => {
    expect(buildLabel(base)).toBe('main · a1b2c3d')
  })
  it('shows the context for local builds', () => {
    expect(buildLabel({ ...base, context: 'local' })).toBe('local · a1b2c3d')
  })
})

describe('buildDate', () => {
  it('formats the build time in UTC', () => {
    expect(buildDate(base)).toBe('21 Dec 2026, 14:03 UTC')
  })
})
