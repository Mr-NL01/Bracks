/// <reference types="vitest/config" />
import { execSync } from 'node:child_process'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import pkg from './package.json' with { type: 'json' }
import launch from './tools/launch.json' with { type: 'json' }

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
  version: pkg.version,
  commit: gitShortSha(),
  pr: process.env.REVIEW_ID ?? null,
  context: process.env.CONTEXT ?? 'local',
  builtAt: new Date().toISOString(),
}

/** What an iPhone shows while the app opens from the home screen: one picture per screen size and theme (tools/icons.cjs). */
const launchScreens: Plugin = {
  name: 'launch-screens',
  transformIndexHtml: () =>
    launch.iphones.flatMap(([w, h, scale]) =>
      ['light', 'dark'].map((theme) => ({
        tag: 'link',
        attrs: {
          rel: 'apple-touch-startup-image',
          href: `/launch/${w}x${h}@${scale}-${theme}.png`,
          media: `(prefers-color-scheme: ${theme}) and (device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${scale}) and (orientation: portrait)`,
        },
        injectTo: 'head' as const,
      })),
    ),
}

/** Makes `sw.js`, which keeps every file on the phone. The page talks to it in src/ui/updates.ts. */
const offline = VitePWA({
  registerType: 'prompt',
  injectRegister: false,
  manifest: false, // it is in /public
  workbox: {
    // The pool is only for the Level lab, not for playing.
    globIgnores: ['**/pool-*.js'],
    globPatterns: ['**/*.{html,js,css,woff2,svg,webmanifest}', '*icon*.png'],
    navigateFallback: '/index.html',
    cleanupOutdatedCaches: true,
  },
})

export default defineConfig({
  plugins: [react(), launchScreens, offline],
  define: {
    __BUILD_INFO__: JSON.stringify(buildInfo),
  },
  test: {
    environment: 'jsdom',
    // Styles are left out of the tests, except where a test reads them (theme.test.ts).
    css: { include: [/theme\.css/, /app\.css\?raw/] },
    include: ['src/**/*.test.{ts,tsx}', 'tests/**/*.test.{ts,tsx}'],
  },
})
