# Bracks

Bram's Tracks game: a relaxing logic puzzle about laying a railway, with 1,100 levels, a daily puzzle and endless new
levels. Play it at <https://brackss.netlify.app>; on an iPhone, add it to the home screen first.

- [SPEC.md](SPEC.md): what the game is (single source of truth)
- [PLAN.md](PLAN.md): the step-by-step build plan and its status
- [CLAUDE.md](CLAUDE.md): house rules for Claude Code sessions

## Develop

```bash
npm install
npm run dev
```

Checks (also run in CI on every pull request): `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`.

Generate levels from the command line (prints timings; `--out` writes JSON):

```bash
npm run gen -- --size 12x16 --count 10 --seed 1
npm run gen -- --size 8x8 --tier 1 --count 10   # only techniques up to tier 1 (up to 4)
npm run pool                                    # remake the candidate pool for the Level lab
npm run levels                                  # pick and order the 100 levels of the Journey from that pool
npm run packs                                   # make the 1,000 levels per size (about 20 minutes)
npm run daily -- --to 2028-12-31                # add daily puzzles up to that date (a few minutes per year)
```

Release: see the house rules in [CLAUDE.md](CLAUDE.md). `npm run levels -- --lock` marks every level as released, so it can't
change any more.

Hosting: Netlify, configured in `netlify.toml`. Every pull request gets a preview link. The main address is only
updated by merges with `[release]` in the pull request title, to save credits.
