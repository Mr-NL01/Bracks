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
| 23 | Bridge levels | 8 · New kinds of levels | ⬜ |
| 24 | Portal levels | 8 · New kinds of levels | ⬜ |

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

**Goal**: solve what stood out in the first two days of playing version 1.0.

**Status**: discussed and decided on 27 December 2026, not built yet. More notes from playing may follow; add them to this step. Building and testing on a preview is free. The release needs 15 Netlify credits, so it waits for the new ones in January.

**Build**

1. **A buffer at the end of a swipe.** In 1.0 a finger that goes about 0.1 cell (0.6 mm) past the last cell already costs a heart.
   - In a row or column that has all its track (green number), the finger has to go almost half a cell past the edge before the next cell counts. The number may turn green during that same swipe.
   - It depends only on numbers the player can see, never on the solution, so it gives nothing away. Everywhere else swipes feel the same as now.
   - Where: `extra()` in `src/engine/slide.ts`, with the distance in `src/data/config.ts`.
2. **Crosses: the cell where the swipe starts decides.** From an empty cell a swipe adds crosses and skips those that are there already; from a cross it clears them.
   - This solves the swipe out of a corner between crosses, which now clears them. Clearing from an empty cell (step 7 playtest) goes away.
   - Where: `decide()` and the kind `undecided` in `src/engine/slide.ts`, the tests in `src/board/touch.test.ts`, the table in SPEC §4.2.
3. **The railway runs from start to finish, but pieces are missing.** After 2 seconds without a move a prompt says: *Add the missing track pieces.*
   - The same place and style as *All track cells found!*. The numbers that are not green yet light up softly.
   - It goes away as soon as the railway is no longer connected or every track cell is on the board. It makes way for a hint, and a new move starts the 2 seconds again.
   - Where: `sameTrack()` from entrance to exit in `src/engine/game.ts` can tell; the prompt is in `src/ui/GameStatus.tsx`.
4. **Show that connections can be changed.** Now it is one sentence in level 3, without a picture.
   - A card in the middle of the screen: *Track can be changed*, a small animation, *Connected the wrong way? Swipe through it again and it takes the new way. That costs nothing.* and the button *Got it*.
   - The animation, on a board of 4×2: track comes in from the left and turns down, with a loose piece to the right of it. A finger swipes straight on; the track now goes straight and joins the loose piece. It uses the real board drawing, so the colours are right in light and dark. With reduced motion: the pictures before and after.
   - It shows in level 3, instead of that sentence, and once more the first time a player sees *All track cells found!*. Whether it was shown is kept in the saved data.
5. **A smoother *All track cells found!*.** Now it comes while the finger is still on the board, and the combo word disappears in that same moment.
   - It waits until the finger is lifted and the combo word has faded out, and then fades in slower. The same goes for the prompt of point 3.
6. **Hints about track.** Measured halfway a level: 2 to 3% of the Smart Hints on Easy give only crosses, but 30 to 47% on Expert.
   - Every Smart Hint about a next step gives at least one piece of track. Crosses that the step needs come along in the same hint, with the reason.
   - **Hints no longer point out track that is connected the wrong way.** That is something for the end of a level. A hint reasons as if those connections are not there yet, and where it lays track, a wrong connection makes way without a word.
   - Once every track cell is on the board and only connections are left, a hint does help with them: it shows the next right connection.
   - Wrong crosses are still pointed out, because they hide a piece of track.
   - The help that comes by itself in levels 1 to 3 follows the same rules.
   - Where: `wrongHint()` and `stepHint()` in `src/solver/hint.ts`, `findWrong()` in `src/engine/assist.ts`, `src/board/coach.ts`.
7. **What a hint placed is frozen.** This goes for Smart Hint and Reveal, and for track and crosses.
   - It works exactly like a given piece, and looks the same: the darker cell. So darker always means: this can't change. (An own yellow was too much like the `?` cell.)
   - Tapping, swiping and Undo leave it alone. Undo still takes back the player's own moves from before the hint.
   - A hint that is only read (*Got it*) places nothing, so it freezes nothing.
8. **Hint pieces stay after a restart**, also after *Retry* without hearts, until the level is solved. A replay after that starts without them.
   - The stars do not remember the hints: a restart makes 3 stars possible again, as it does now. The player has invested in the level, so that is fine.
   - Pieces that are kept give no points and don't count for the progress bar, like given pieces.
   - They are also kept when the player leaves right after a restart, before the first move. In 1.0 there is nothing to save at that moment.

9. **A small page *Licences***, with a link at the bottom of Settings.
   - The licence texts of everything that comes with the game: the font Baloo 2 (SIL Open Font License), React (MIT) and the parts for playing offline (MIT). Their licences ask for this, and 1.0 doesn't have it.
   - On the same page, one line about the puzzle: *Based on the classic Train Tracks puzzle, published by Philipp Hübner in 2008 as Dampfross, among others.*
   - A test checks that every package that ends up in the game is on the page.
10. **Other names for two hints**, because Connect Tracks uses the same ones: *Smart Hint* becomes **Next step** (`src/ui/HintCards.tsx`) and *Only one opening* becomes **Dead end** (`src/solver/techniques.ts`). Chosen on 28 December 2026. Change them in SPEC.md too.

**Saved data**: a game in progress also keeps which cells are frozen (points 7 and 8). Games saved by 1.0 have no frozen cells and must still load. Add `v1.1.json` to `src/ui/saves` (SPEC §11).

**Decided on 28 December 2026**
- A hint keeps costing a star when the player does not restart: one hint means 2 stars at most (SPEC §4.6).
- The track keeps its look for now. Three others were compared (wooden toy track, gravel bed, coloured rails).

**Test checkpoint**
- [ ] Fill a row in one swipe and shoot a little past the end: no heart lost. And do normal swipes still feel the same?
- [ ] Swipe crosses out of a corner that is closed in by crosses. Swipe from a cross to clear them.
- [ ] Connect start and finish with pieces missing: does the prompt come at the right moment, and is it clear?
- [ ] Is the card about changing track clear for somebody who never played before? In light and in dark.
- [ ] *All track cells found!*: does it come in smoothly now?
- [ ] Use hints halfway a Hard or Expert level, also with some track connected the wrong way: is every hint worth its ticket?
- [ ] Try to change a hint piece, use Undo, restart, and leave and come back: it stays. Solve the level and play it again: it is gone.
- [ ] An unfinished game from version 1.0 goes on where it was.
- [ ] Open *Licences* at the bottom of Settings: easy to find, easy to read, and easy to leave?
- [ ] Do the new hint names feel right while playing?

**Release**: version 1.1.0, following the release rules in CLAUDE.md.

---

## Phase 8 · New kinds of levels

Decided: Bracks gets levels with bridges, and after that levels with portals. One step each, and every step starts with a design to discuss before anything is built. The released levels don't change; these are new ones.

### Step 23: Bridge levels

**Goal**: levels where the railway crosses itself on a bridge: one cell with a straight track across and another one over it.

**Discuss first**
- Where they live: a new pack in Levels, and later also in Endless and the daily puzzle? How many, and in which sizes?
- What the player sees at the start: are bridges given, or does the player find them?
- How to lay one with the same swipes as now: straight across existing track makes a bridge?
- How the numbers count a bridge. A logical choice: one cell, so it counts once in its row and once in its column.

**What it touches**: the board model (now two connections make a complete cell, a bridge has four), the swipe rules, the solver that checks for one solution, the rule solver behind difficulty and hints, the generator, drawing the bridge, the light at the end, a short tutorial.

### Step 24: Portal levels

**Goal**: levels where the railway goes in at one cell and comes out at another.

**Discuss first**
- Portals in pairs, each pair with its own colour or sign? How many pairs on a board, and are they always given?
- Does a portal cell count for the numbers of its row and column?
- Can the player choose the side where the track comes out, or is it fixed?

**What it touches**: the same parts as step 23, and everything that follows the track from cell to cell, because neighbours on the route are no longer always next to each other.

---

## Later

Before the end of 2027: more daily puzzles (`npm run daily -- --to 2028-12-31`) and a release, because they stop after 31 December 2027.

Look into another free host without a badge, such as Cloudflare Pages. A new address starts with an empty storage, so everybody then moves their progress with a backup code (Settings → Backup).

The project on GitHub stays public for now. On a private project Netlify only builds changes from people in the Netlify team, and the changes of a session carry the name Claude, so previews would wait for approval or be blocked. Look at this again together with another host.

More ideas are in SPEC §13.
