/// <reference types="vitest/config" />
import { execSync } from 'node:child_process'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Build info shown on screen, so you can see which version you're looking at.
// Netlify sets COMMIT_REF, REVIEW_ID (pull request number) and CONTEXT.
function gitShortSha(): string {
  const ref = process.env.COMMIT_REF ?? process.env.GITHUB_SHA
  if (ref) return ref.slice(0, 7)
  try {
    return execSync('git rev-parse --short=7 HEAD').toString().trim()
  } catch {
    return 'local'
  }
}

const buildInfo = {
  commit: gitShortSha(),
  pr: process.env.REVIEW_ID ?? null,
  context: process.env.CONTEXT ?? 'local',
  builtAt: new Date().toISOString(),
}

export default defineConfig({
  plugins: [react()],
  define: {
    __BUILD_INFO__: JSON.stringify(buildInfo),
  },
  test: {
    environment: 'jsdom',
    // Other styles are left out of the tests; this one is checked for contrast.
    css: { include: [/theme\.css/] },
    include: ['src/**/*.test.{ts,tsx}', 'tests/**/*.test.{ts,tsx}'],
  },
})
