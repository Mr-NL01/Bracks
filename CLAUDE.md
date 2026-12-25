# Bracks: house rules for every session

Bracks is a train-tracks logic puzzle, built as a web app / PWA for the iPhone first.

## Before you start
- Read **SPEC.md** (the single source of truth) and **PLAN.md** (the step-by-step build plan).
- A request like "Do step N of PLAN.md" means: build exactly that step, nothing from later steps.

## How we work
- One step = one session = one branch = one pull request. Never push to `main` directly.
- Netlify credits are limited: a merge only updates the main site if the pull request title has `[release]`.
  Only when the user asks for a release. Previews are free.
- Family plays the main site since version 1.0. Before every release: set the version in `package.json`, lock the
  levels (`npm run levels -- --lock`), and add a save of that version to `src/ui/saves` if the saved data changed (SPEC §11).
- At the end of a step, tell the user what to test, following the step's **Test checkpoint** in PLAN.md.
- In the same pull request, tick the step off in PLAN.md's status table (⬜ → ✅) once the user is happy.
- If a decision changes, update SPEC.md and add a line at the end of its decisions log (§14).
  SPEC.md says how the game works now: also remove what is no longer true.
- The user writes in plain language and tests on an iPhone. Keep explanations short and non-technical.
- Never use em dashes in text written for the user.

## Code rules
- `src/engine`, `src/solver` and `src/generator` are pure TypeScript with **no UI dependencies** (enforced by ESLint).
  UI lives in `src/ui` and `src/board`. Layout: SPEC §10.
- **Every step adds tests** (Vitest). CI runs typecheck, lint, tests and build on every pull request.
- **Mobile first**: portrait iPhone, safe areas (notch / home bar), touch before mouse.
- **Theming**: every colour comes from the CSS variables in `src/ui/theme.css`. No hard-coded colours
  in components. Dark mode follows the system setting by default (SPEC §9.1); check both themes.
- Respect reduced motion (`prefers-reduced-motion`) for every animation.
- **Never lose a player's progress**: released levels never change or move, and every older save must still load (SPEC §11).
- Tunable numbers (timings, ticket rewards, ...) go in `src/data/config.ts`, not scattered in code.

## Commands
- `npm run dev` · dev server
- `npm run typecheck` · `npm run lint` · `npm test` · `npm run build`
- Run all four before pushing.
- `npm run pool` · remake the candidate levels; `npm run levels` · pick and order the 100 of the Journey from them
- `npm run packs` · remake the 1,000 levels per size (about 20 minutes)
- `npm run daily -- --to 2028-12-31` · add daily puzzles up to that date (a few minutes per year)
- `node tools/icons.cjs` · redraw the app icon and launch screens (needs Playwright)
