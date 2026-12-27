# Bracks: Build Plan

Step-by-step plan to build Bracks as described in [SPEC.md](SPEC.md). **Each step ends with a test checkpoint.** We test, adjust if needed, and only then move to the next step.

## How we work

1. **One step = one cloud session = one pull request.** Start a session at claude.ai/code (or in the Claude iPhone app → Code) on repo `Mr-NL01/Bracks`, branch `main`, and type:
   > `Do step N of PLAN.md`
2. Claude builds the step, opens a **pull request**, and tells you what to test.
3. Netlify posts a **preview link** on the pull request. Open it on your iPhone and go through the step's **Test checkpoint**.
4. Give feedback **in the same session** ("the X chain is too sensitive", "make the clues bigger"). Claude updates the same pull request and the preview refreshes.
5. When you're happy, **merge** the pull request on GitHub. Claude ticks the step off in the status table below as part of that pull request.
6. If a decision changes, Claude also updates SPEC.md and adds a line to its decisions log (§14), so the spec stays the single source of truth.

Steps can be reordered or split if a checkpoint shows we need to.

The texts of finished steps say what was planned and built **at that time**. Playtests changed some of it later; how the game works now is in SPEC.md.

## Status

| # | Step | Phase | Status |
|---|---|---|---|
| 1 | Setup, hosting and access check | 0 · Setup | ✅ |
| 2 | Board model and level format | 1 · Engine | ✅ |
| 3 | Level generator + uniqueness solver | 1 · Engine | ✅ |
| 4 | Rule solver + Level lab | 1 · Engine | ✅ |
| 5 | Advanced techniques + level pool | 1 · Engine | ✅ |
| 6 | Board on screen (plain) | 2 · Playable | ✅ |
| 7 | **Controls** (key checkpoint) | 2 · Playable | ✅ |
| 8 | Game rules: checking, hearts, timer, win | 2 · Playable | ✅ |
| 9 | Visual design | 3 · Look & feel | ✅ |
| 10 | Micro-animations | 3 · Look & feel | ✅ |
| 11 | Finish animation + stats page | 3 · Look & feel | ✅ |
| 12 | Home, level grid, saving | 4 · Game loop | ✅ |
| 13 | Stars, tickets and hints | 4 · Game loop | ✅ |
| 14 | Tutorial | 4 · Game loop | ✅ |
| 15 | Installable app + offline | 4 · Game loop | ✅ |
| 16 | Endless mode + generator settings | 4 · Game loop | ✅ |
| 17 | The 100 levels | 5 · Content | ✅ |
| 18 | Polish: logo, backup, install tip | 5 · Content | ✅ |
| 19 | Level menu + 1,000 new levels | 6 · More to play | ✅ |
| 20 | Better Endless | 6 · More to play | ✅ |
| 21 | Daily puzzle + go-live of v1.0 | 6 · More to play | ✅ |
| 22 | Version 1.1: notes from the first days | 7 · After the go-live | ⬜ |

---

## Phase 0 · Setup

### Step 1: Setup, hosting and access check

**Goal**: an empty app that builds, deploys and opens on your phone, and proof that cloud sessions can work on the repo.

**Built**
- Project skeleton: Vite + React + TypeScript, linting, Vitest.
- `CLAUDE.md` with the house rules for every future session: read SPEC.md and PLAN.md first; engine/solver code has no UI dependencies; every step adds tests; mobile-first; update the status table and the decisions log.
- GitHub Actions check on every pull request: type check, tests, build.
- `netlify.toml` (build command, output folder, previews per pull request).
- Placeholder page: "Bracks" plus the build number and date, so you can see which version you're looking at.
- Theme foundation: colours as CSS variables with a light and a dark set, following the system setting (`prefers-color-scheme`) by default (SPEC §9.1). The placeholder page already switches with the phone.

**Your part (one time, ~5 minutes)**: go to netlify.com → sign up with GitHub → **Add new site → Import an existing project → GitHub** → allow access to `Bracks` → **Deploy**. The settings come from `netlify.toml`.

**Test checkpoint**
- [ ] The session could read the repo and open a pull request (this is the access check).
- [ ] The Netlify preview link opens on your iPhone and shows the build number.
- [ ] Safari → Share → **Add to Home Screen** works (full install polish comes in step 15).
- [ ] Switch the iPhone between light and dark (Control Center): the placeholder page follows without reloading.

---

## Phase 1 · Engine (riskiest part first)

### Step 2: Board model and level format

**Goal**: the game's "brain" can describe a board, a level and a solution.

**Built**
- Cell/edge model, pieces (`H V NE NW SE SW`), entrance/exit, clues (SPEC §4.1, §7.2).
- Level file format + a checker (clues match the solution, entrance/exit on the border, path is one simple route).
- 3 hand-made test levels: 8×8, 10×12, 12×16.
- A `/debug` page that draws each level and its solution with plain squares and lines.

**Test checkpoint**
- [ ] Open `/debug` on your phone: all 3 levels and solutions show correctly.
- [ ] **First impression of 12×16 on your screen**: are the cells big enough? (Decide early; this affects everything after.)

### Step 3: Level generator + uniqueness solver

**Goal**: the computer makes valid levels with exactly one solution.

**Built**
- Random route maker with tuning knobs (coverage %, how many turns).
- Exact solver that counts solutions (stops at 2).
- Add givens until unique, then remove every given that isn't needed (SPEC §7.2–7.3).
- `/debug/generator` page: pick a size and seed → generate → see puzzle, solution, number of givens and how long it took.
- Command-line generator for later batch use.

**Test checkpoint**
- [ ] Generate ~10 levels at 8×8, 10×12 and 12×16. Do they look like interesting routes (not long boring straights)?
- [ ] Is 12×16 generation fast enough (target: under ~10 s per level)? If not, Claude applies the backup plan from SPEC §7.3 before we continue.
- [ ] Adjust the knobs (coverage, turns) until the routes look right to you.

### Step 4: Rule solver + Level lab

**Goal**: the computer solves levels the way a person does, step by step, and explains each step. This later becomes the Smart Hint, and it grades difficulty.

**Built**
- Techniques T1–T9 from SPEC §7.4, each with its explanation text.
- Difficulty tier and score per level.
- **Level lab** page: open a level, press **Next step** to see the solver's next deduction highlighted with its explanation; see which techniques a level needs.

**Test checkpoint**
- [ ] Step through 3–5 levels. Does each explanation make sense to you as a player?
- [ ] Do the tiers feel right (a tier 1 level feels easier than a tier 2)?
- [ ] Rewrite any hint text you don't like; Claude updates it.

### Step 5: Advanced techniques + level pool

**Goal**: harder levels for packs 3–4 and a big pool to choose the 100 from.

**Built**
- Techniques T10–T12, speed improvements for 12×16.
- Batch generation of a candidate pool (~400 levels across all sizes and tiers), with statistics.
- Level lab: filter by size/tier, **approve / reject** buttons, notes.

**Test checkpoint**
- [ ] Browse the pool in the lab; approve a handful of favourites and reject some duds (this trains your eye for step 17).
- [ ] Is there enough variety at every size?

---

## Phase 2 · Playable

### Step 6: Board on screen (plain)

**Goal**: the real game board, still in plain looks, at every size.

**Built**
- SVG board: clues, entrance/exit stubs, shaded givens, X, `?` tiles, stubs and full pieces.
- Fits the phone screen: width up to 12 columns, tall boards up to 16 rows, iPhone notch/home-bar safe areas.
- Two-finger pinch zoom/pan with clue numbers pinned to the edges (SPEC §6.2).
- Top bar with level number and a timer (not ticking yet).

**Test checkpoint**
- [ ] Open levels of every size on your phone: is everything readable and does it fit?
- [ ] Zoom in on a 12×16 board: do the clues stay visible?

### Step 7: Controls ⭐ key checkpoint

**Goal**: the game *feels* right in your hands. Nothing is checked yet: you can play freely on any level to judge the feel.

**Built** (exactly as SPEC §4.2)
- Tap = X, tap on X = clear, double tap = `?` track.
- Slide from an empty or X cell = chain of X over empty cells.
- Slide from a track cell = lay track along your finger; snapping, so a wobbly swipe still makes a straight line.
- Undo (a whole slide = one undo).
- A hidden **tuning panel** (opened from the debug menu) with sliders for the double-tap window and slide sensitivity, so you can tune them on the phone itself.

**Test checkpoint**
- [ ] Complete a full row of 10 track cells in one swipe.
- [ ] X out a whole row in one swipe; tap a single X; tap it again to clear.
- [ ] Double tap a cell for `?`, then slide track out of it.
- [ ] Fast tapping on several cells in a row: does every tap register correctly?
- [ ] Set the tuning sliders to what feels best; those become the defaults.
- [ ] Decide: is "slide back to remove the last step" wanted?

**Anything that feels off gets changed here, before we continue.**

### Step 8: Game rules: checking, hearts, timer, win

**Goal**: a complete, playable game, still plain-looking.

**Built**
- Instant checking (SPEC §4.3), including the delayed check of a single-tap X (SPEC §4.2).
- 3 hearts, the **Out of hearts** dialog (Retry / Keep going).
- Clue states (green when done, red if over), progress bar.
- Timer at the top: starts at your first move, pauses in the background, stops at the win.
- Score and combo (as plain text for now), win detection, a simple "Solved" message.

**Test checkpoint**
- [ ] Play 5 levels start to finish, including some mistakes on purpose.
- [ ] Double-tap a track cell quickly: no heart lost.
- [ ] Leave the app mid-level and come back: the timer paused.
- [ ] **The big question: is it fun?** If not, we fix the core here, before spending time on polish.

---

## Phase 3 · Look & feel

### Step 9: Visual design

**Goal**: Bracks gets its own look.

**Built**
- **Two style directions** you can switch between in the preview, e.g. *Warm wood* (cream board, chunky wooden sleepers) and *Clean modern* (flat, crisp, minimal), both following SPEC §9.1. *Warm wood* was chosen; *Clean modern* is removed.
- Typography, colours, pack accent colours, dark mode ("night railway"), following the system setting by default (SPEC §9.1).

**Test checkpoint**
- [ ] Compare both styles on your phone, in light and dark mode. Pick one, or mix parts of both.
- [ ] Toggle the iPhone's system appearance mid-level: the board switches theme live, nothing becomes unreadable.

### Step 10: Micro-animations

**Goal**: every action feels alive (SPEC §9.2).

**Built**: track drawing and sleepers snapping in, X drawing, clue pop, line shimmer, mistake shake and heart crack, floating score, combo words, progress bar, reduced-motion fallback.

**Test checkpoint**
- [ ] Play 2–3 levels. Is anything too slow, too much or too subtle? Claude tunes durations from your notes.
- [ ] Turn on iPhone **Reduce Motion** (Settings → Accessibility → Motion): the game should switch to calm fades.

### Step 11: Finish animation + stats page

**Goal**: the end of a level feels rewarding (SPEC §9.3–9.4).

**Built**: light runs along the finished track (tap to skip) → X cells fade back → stats card (time, stars, mistakes, hints, pieces, best combo, score) → **Next level** with the slide transition.

**Test checkpoint**
- [ ] Finish a few levels: does the light run feel good, with the right speed?
- [ ] Is the stats page quick to read? Anything missing or unnecessary?
- [ ] Replay a level faster: does **New best!** appear?

---

## Phase 4 · Game loop

### Step 12: Home, level grid, saving

**Built**: splash, home (Continue · Level N + Levels), level grid (4 pages × 25 tiles, 5 × 5), unlocking in order, saving progress and best times, **resume mid-level** (board, hearts and timer), settings screen.

**Test checkpoint**
- [ ] Swipe through the 4 pages; tiles show stars and best times.
- [ ] Close the app completely mid-level and reopen: everything restored.
- [ ] Settings work (dark mode Auto/Light/Dark with Auto as default, reduced motion, reset progress with confirmation).

### Step 13: Stars, tickets and hints

**Built**: star rules, tickets (start with 5, earn per 3 stars, pack bonus), **Smart Hint** (live rule solver on your current board, highlighted with explanation card) and **Reveal**.

**Test checkpoint**
- [ ] Get stuck on purpose and use a Smart Hint: is the explanation helpful?
- [ ] Does the ticket economy feel generous enough, or too generous? Tune the numbers.

### Step 14: Tutorial

**Built**: levels 1–3 with interactive overlays teaching tap, double tap and both slides, plus one rule per level. Replayable from settings.

**Test checkpoint**
- [ ] Hand your phone to someone who has never seen the game and **don't explain anything**. Can they play level 4 on their own?

### Step 15: Installable app + offline

**Built**: app icon, launch screen, full-screen mode when installed from the home screen, offline play, a gentle "new version available" refresh, overall stats screen.

**Test checkpoint**
- [ ] Install from Safari to your home screen; it opens full-screen like a real app.
- [ ] Airplane mode: the game still works.
- [ ] After a new version is merged, the app picks it up.

### Step 16: Endless mode + generator settings

**Goal**: besides the 100 fixed levels, the game can make new levels on your phone, with the generator settings you choose (SPEC §6.4).

**Built**
- **Settings → Level generator**: size, coverage, straightness, longest straight, extra givens, look-ahead. Defaults are the values tuned in step 3; a **Reset to defaults** button. Saved on the phone.
- **Endless** button on Home: a new level is generated with those settings (in the background, so the screen never freezes) and played like any other level, with timer, hearts and hints.
- A small endless stats line: levels played, best time per size.

**Test checkpoint**
- [ ] Change a setting (e.g. size 12×16, longest straight 4), start Endless: the level follows the settings.
- [ ] Close and reopen the app: the settings are still there.
- [ ] Making a 12×16 level on the iPhone feels quick enough (target: a few seconds at most).

---

## Phase 5 · Content

### Step 17: The 100 levels

**Built**: final generation run; curation in the Level lab; ordering into 4 packs of 25 following the size and tier curve (SPEC §6.1); automated test that checks all 100 levels.

**Test checkpoint**
- [ ] Play the first, middle and last few levels of each pack: does difficulty rise smoothly?
- [ ] Swap out any level you don't like (the lab has the pool).

### Step 18: Polish

**Built**
- Pause menu with Home on the left and Restart on the right, without a question.
- Updates never cost progress (SPEC §11), and a **backup code** in Settings for another phone or a new address.
- New logo: one track in the shape of a B, on the dark blue of dark mode.
- A phone on its side shows "Turn your phone upright", and the clock stops.
- A tip on Home to install the game before playing.
- 11×11 is out of the 100 levels; it gets its own pack in step 19.
- Playtest: **Keep going** without hearts costs 10 tickets, and screens no longer bounce when you pull them.

**Test checkpoint**
- [ ] The tip on Home is clear, and stays away after you close it.
- [ ] Turn the phone on its side during a level and back: the time went on where it stopped.
- [ ] Settings → Backup: copy the code, reset your progress, restore it: everything is back.
- [ ] The logo looks good on your home screen (install from the main address; a preview shows a letter).

---

## Phase 6 · More to play, and the go-live

### Step 19: Level menu and 1,000 new levels

**Goal**: enough levels for weeks, sorted by size and difficulty.

**Built**
- **Continue** on Home stays: it goes on with the last level, in any pack.
- **Levels** opens a menu with a row per pack and how much of it is solved:
  - *Journey*: Meadow, Valley, Harbour, Night (the 100 levels of step 17).
  - *Square*: 8×8, 9×9, 10×10, 11×11, 12×12.
  - *Tall*: 8×12, 10×12, 10×14, 12×14, 12×16.
- Every size has 100 levels: 25 each of Easy, Medium, Hard and Expert. All packs and difficulties are open; the levels inside open one by one.
- A test checks all 1,100 levels, and the app still opens quickly.
- From the playtest: a landscape above the board for each difficulty, and in levels 1 to 3 help that comes by itself when a player is stuck. Tidier on an iPad and a computer.

**Test checkpoint**
- [ ] Find your way: open a pack, choose a difficulty, play a level, go back.
- [ ] Continue opens the level you played last, also from a size pack.
- [ ] Play an Easy and an Expert level of a few sizes: does the difficulty fit the name?
- [ ] Play the tutorial again (Settings) and wait after its steps: is the help clear, and does it come at the right moment?

### Step 20: Better Endless

**Goal**: new levels without end, in the size and difficulty you like.

**Built**
- **Endless** opens a choice: 10 sizes, and Easy, Medium, Hard or Expert. It is remembered.
- An unfinished level stays: **Continue**, or **New level**.
- The sliders of step 16 are under **Advanced**, no longer in Settings.
- Stars in Endless earn tickets by the same rule as other levels: 3 stars is 1 ticket.
- Your stats shows the best time for every size and difficulty.
- From the playtest: one swipe can go through several complete pieces, such as a closed ring, and they all take its shape.

**Test checkpoint**
- [ ] Choose a size and difficulty and play a few: do they fit your choice, and is it still chosen the next time?
- [ ] Does the number of tickets feel right, now that they also buy new hearts?
- [ ] Swipe in one go from a piece through a closed ring: does it follow your finger, and does the rest still feel the same?

### Step 21: Daily puzzle and go-live

**Goal**: a reason to open Bracks every day, and then the release for family.

**Built**
- One puzzle for every date from 1 December 2026 to the end of 2027, the same for everyone, made in advance (`npm run daily`).
- Every day of the week its own kind of level, from Monday (small and easy) to Sunday (hard), at most 10×12 (SPEC §6.5).
- A streak for puzzles solved on their own date. Older ones can still be played, for stars.
- Home starts with the daily puzzle; a calendar shows all of them.
- **Go-live of v1.0**: all levels locked, a check of the whole game and its documents, and a message with the address shows the name and icon.

**Test checkpoint**
- [ ] Home: is it clear what to do first, and do the words on the buttons make sense, before and after solving the daily puzzle?
- [ ] Play today's puzzle: is the streak clear, and do you like the end?
- [ ] Open the calendar and play a few older ones, each of another day of the week. Does every kind feel different, and is Sunday not too hard for the family?
- [ ] Two phones show the same puzzle on the same day; the next day there is a new one, and the streak goes up.
- [ ] Sign off on v1.0. 🎉

**After merging**: open <https://brackss.netlify.app>, check that Settings says *Version 1.0.0*, and send the address to family.

---

## Phase 7 · After the go-live

### Step 22: Version 1.1: notes from the first days

**Not decided yet**: this is the to-do list to discuss. More notes will follow. Building and testing on a preview is free; the release waits for new Netlify credits in January.

| # | Note | What happens in 1.0 | Idea |
|---|---|---|---|
| 1 | A small buffer at the end of a swipe that fills a row | A finger that goes about 0.1 cell (0.6 mm) past the last cell already costs a heart | In a row or column with a green number, the finger has to go almost half a cell further. Nothing is given away: the player sees that number |
| 2 | A swipe out of a corner between crosses should add crosses | The first other cell decides. It has a cross, so the swipe clears | The cell where the swipe starts decides: from an empty cell it adds, from a cross it clears |
| 3 | The railway runs from start to finish, but pieces are missing | Nothing tells it | After 2 seconds without a move: *The railway is connected! Now add the missing pieces.* The numbers that are not green yet light up |
| 4 | Show that connections can be changed | One sentence in level 3, without a picture | A card with a small animation in level 3, and once when *All track cells found!* shows for the first time |
| 5 | A smoother *All track cells found!* | It comes while the finger is still on the board, and the combo word disappears at the same moment | Wait until the finger is lifted and the combo word is gone, then fade in slower |
| 6 | Hints about track instead of crosses | Halfway a level, 2 to 3% of the Smart Hints on Easy give only crosses, but 30 to 47% on Expert | Every next step contains track; the crosses it needs come along. Pointing out something wrong stays |
| 7 | What a hint placed is frozen | It can be changed like any other piece, and Undo takes it away | It works like a given piece, crosses too, and Undo leaves it. Has to be kept in the saved game |
| 8 | Hints stay after a restart, until the level is solved | Restart takes the hints away and forgets that they were used, so 3 stars are still possible | The pieces stay, and so does their effect on the stars. After solving, a replay starts clean |

**To decide**: (2) can a swipe from an empty cell still clear crosses, (7) do hint pieces look like given pieces or get their own colour, (8) do the stars remember the hints after a restart.

## Later

Before the end of 2027: more daily puzzles (`npm run daily -- --to 2028-12-31`) and a release, because they stop after 31 December 2027.

Look into another free host without a badge, such as Cloudflare Pages. A new address starts with an empty storage, so everybody then moves their progress with a backup code (Settings → Backup).

Other game modes, one step each: first bridges (the track crosses itself), then portals. More ideas are in SPEC §13.
