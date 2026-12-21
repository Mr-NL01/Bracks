# Bracks

Bram's Tracks game: a relaxing logic puzzle about laying a railway.

- [SPEC.md](SPEC.md): what the game is (single source of truth)
- [PLAN.md](PLAN.md): the step-by-step build plan and its status
- [CLAUDE.md](CLAUDE.md): house rules for Claude Code sessions

## Develop

```bash
npm install
npm run dev
```

Checks (also run in CI on every pull request): `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`.

Hosting: Netlify, configured in `netlify.toml`. Every pull request gets a preview link.
