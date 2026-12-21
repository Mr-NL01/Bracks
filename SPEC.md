# Bracks — Game Specification

> **Bracks** (tracks + Bram) is a relaxing logic puzzle about laying a railway. The player uses number clues to work out where the track runs.
>
> Status: **Draft v0.2** · 2026-12-21 · Repo: `github.com/Mr-NL01/Bracks`

**Changes in v0.2**: mascot removed (no train or character anywhere) · after each level the light runs along the track, then a short **stats page with solve time** and a **Next level** button · English only · **100 levels**, grids from **8×8 up to 12×16** · level select brainstorm (§6.3) · no sound or music in v1 · cloud workflow (§15).

---

## 1. Summary

| | |
|---|---|
| **Genre** | Logic puzzle ("train tracks" family), single player |
| **Platform** | Web app / PWA: plays in the browser and installs to the iPhone home screen, works offline |
| **Orientation** | Portrait, phone first; also works on tablet and desktop |
| **Language** | English only |
| **Session length** | 2–12 minutes per level (8×8 → 12×16) |
| **Business model** | None: no ads, no shop, no accounts |
| **Audio** | None in v1 |
| **Not included** | Multiplayer, leaderboards, fake social stats ("68% of players…"), ads, mascots |
| **Later** | Daily puzzle + streak, endless mode, sound, extra mechanics (§13) |

**Design pillars**

1. **Fair logic.** Every level has exactly one solution, and you can always reach it by reasoning, never by guessing.
2. **Tactile and alive.** Every action has a satisfying response: sleepers snap in, numbers pop, light runs along your finished route.
3. **Calm progress.** No pressure and no dark patterns. Your time is recorded so you can beat it, but nothing ever counts down.

---

## 2. Reference analysis (what the two videos show)

Both recordings show a commercial app ("Connect Tracks"), levels 297 (8×8) and 298 (10×10). Bracks borrows the **puzzle genre and interaction ideas**, not the look. All art, logo, names and text are original.

**Observed mechanics**

- Square grid with a **number above every column and beside every row**: how many cells in that line contain track.
- The route **enters at one border cell and leaves at another** (marked by track stubs that stick out of the grid).
- A few **pre-placed track pieces** (shaded cells, locked).
- The player **draws track by swiping** across cells; an open end shows a small `?` stub until its second connection is known.
- The player **marks empty cells with X** (tap, or swipe across several).
- A clue **turns green** when its line is satisfied.
- **3 hearts**: a wrong track or X shows a red mark and costs a heart (the game checks against the known solution).
- **Progress bar** (0–100%).
- **Score** with floating `+40`, `+180` numbers and escalating combo words.
- **Place Track** tool: mark a cell as "track here, shape unknown" (`?` tile), or pick one of 6 piece shapes from a tray.
- **Smart Hint**: highlights cells and names a logic rule, e.g. *"Only One Opening — this tile has only one opening, no tracks can be placed here."*
- **Level complete**: celebration banner, then a glow runs along the finished route from entry to exit while a counter ticks up the pieces. After that come a leaderboard, a streak screen and a score screen with a mascot.

**What we keep, change and drop**

| Keep (genre basics) | Improve | Drop |
|---|---|---|
| Row/column count clues | Undo button (the reference has none) | Leaderboards, "you beat 93% of players" |
| Entry/exit on border, given pieces | Bigger boards (up to 12×16) that use the tall phone screen | Ads |
| Swipe to draw, X to exclude | Smart Hint that *teaches* the technique with an animated highlight | Mascots and characters of any kind |
| Hearts + instant mistake feedback | A short **stats page with solve time and personal best** | "IQ Level Up" framing, banner pop-ups |
| Glow running along the finished route | Stars → tickets economy | Sound (for now) |

---

## 3. Puzzle rules (player-facing)

1. Lay **one continuous railway** from the **entrance** to the **exit**. Both sit on the edge of the grid.
2. Track pieces are **straights** (─ │) and **curves** (┌ ┐ └ ┘). There are no crossings, no branches and no dead ends.
3. The railway **never loops** and never visits a cell twice.
4. The **number beside a row / above a column** says exactly how many cells in that line contain track.
5. **Shaded pieces** are given and cannot be changed.

There is always exactly one solution.

---

## 4. Core gameplay

### 4.1 Cell and edge model (how the game stores the board)

Every cell has 4 sides (N, E, S, W). The board state is a set of **edges** between neighbouring cells (and between border cells and the outside):

| Edge state | Meaning |
|---|---|
| `unknown` | not decided |
| `track` | the railway crosses this edge |
| `blocked` | the railway does not cross this edge (rarely set directly by the player; mostly derived) |

Plus a per-cell flag: `empty` (player marked X).

What the player sees follows from this:

- 0 track edges + X → **X cell**
- 1 track edge → **stub** with a `?` at the open side
- 2 track edges → **full piece** (straight or curve)
- "Place Track" `?` tile → cell marked *has track, shape unknown*

This model makes partial knowledge natural ("I know the track goes up from here, but not where it comes from"), and the hint solver uses the same model (§7.4).

### 4.2 Controls

| Gesture | Result |
|---|---|
| **Drag** across cells | Lays track along the drag path (edges between consecutive cells become `track`) |
| **Tap** an empty cell | Marks X |
| **Tap** an X | Clears it |
| **Drag starting on an X** | Paints X across the swept empty cells |
| **Long-press** a cell | Opens a piece tray: `?` (track, shape unknown), ─, │, ┌, ┐, └, ┘ |
| **Tap** a player-placed track | Selects it and shows the piece tray (change or delete) |
| **Two-finger pinch / drag** | Zoom and pan (large boards, §6.2) |
| **Undo** button | Steps back (mistakes are never placed, so undo never refunds a heart) |

A small **tool toggle** (Track / X / Erase) sits under the board for players who prefer explicit modes. Gestures stay the default. *Playtest this early: the reference app's gesture split was not fully clear from the video.*

### 4.3 Mistakes and hearts

- Each level starts with **3 hearts**.
- Any action that contradicts the solution (track edge that isn't in the solution, X on a track cell, wrong piece shape) is **rejected**: the cell shakes, a red mark flashes, and one heart breaks.
- At 0 hearts the **Out of hearts** dialog offers:
  - **Retry**: clean board, hearts restored, timer reset.
  - **Keep going**: board kept, hearts restored, timer keeps running, but the level can now earn at most ★.
- Setting **Purist mode** (later, optional): no instant checking, just a "Check" button. Not in v1.

### 4.4 Time

- The timer **starts at your first move** (not when the board appears) and **stops when the last piece is placed**.
- It **pauses** when the pause sheet is open or the app goes to the background.
- In game, a small `mm:ss` shows in the top bar. You can hide it in settings and it is still recorded.
- Time doesn't affect stars. It's a personal record to beat on replay.

### 4.5 Feedback while solving

- **Clue states**: neutral → **green** with a small pop when exactly satisfied → **red** if the line has too many track cells (only possible via `?` tiles, since wrong edges are rejected).
- **Progress bar**: percentage of solution facts known (track cells + X cells).
- **Score**: each newly correct fact gives points. Quick consecutive correct moves (within ~2.5 s) build a **combo**: ×1 → ×2 → … The combo word appears briefly above the board:
  *Nice → Smooth → On Track! → Full Steam! → Express! → Bullet Train!*
- **Assist (setting, default off)**: when a line's clue is satisfied, fill the rest of that line with X automatically.

### 4.6 Stars and tickets

| Stars | Requirement |
|---|---|
| ★★★ | Solved with **no mistakes and no hints** |
| ★★ | Solved with at most 1 mistake **or** 1 hint |
| ★ | Solved |

- Your **best stars, best time and best score per level** are saved. Replaying can improve them.
- **Tickets 🎟** are the hint currency:
  - Start with **5 tickets**.
  - Earn **+1 ticket for every 3 new stars** (stars counted once per level, at your best result).
  - **+3 tickets bonus** for finishing a pack of 20 levels.
  - All numbers live in one config file so they are easy to tune.

---

## 5. Hints

| Hint | Cost | What it does |
|---|---|---|
| **Smart Hint** 💡 | 1 🎟 | The rule solver finds the **easiest next deduction** from the current board, dims the rest of the board, highlights the cells involved, and shows a card with the rule name and a one-line explanation. Tap **Apply** to make the move, or **Got it** to do it yourself. |
| **Reveal** 🔍 | 1 🎟 | Tap a cell: its true content (piece or X) is placed. |

Smart Hint card example:

> **Line is full** — Row 4 needs 3 track cells and already has 3. The other cells in this row must be empty.

Using a hint counts against stars (§4.6).

---

## 6. Levels

### 6.1 The 100 levels

Levels come in **5 packs of 20**. Each pack has its own accent colour and a clear step up in size and logic. Size makes a level *longer*; the technique tier (§7.4) makes it *harder*. Both rise together, with a few easier "breather" levels in each pack.

| Pack | Levels | Grid sizes | Techniques (§7.4) |
|---|---|---|---|
| 1 · Meadow | 1–20 | 8×8 → 9×9 | Tier 1 (levels 1–3 are the tutorial) |
| 2 · Valley | 21–40 | 9×9 → 10×10, 10×12 | Tier 1–2 |
| 3 · Harbour | 41–60 | 10×12 → 11×11, 12×12 | Tier 2 |
| 4 · Mountain | 61–80 | 12×12 → 12×14 | Tier 2–3 |
| 5 · Night | 81–100 | 12×14 → 12×16 | Tier 3 (a few tier 4) |

**Tutorial (levels 1–3, 8×8 with extra givens)**: interactive overlays show each gesture (draw track, mark X, long-press tray) and one rule per level. No hearts lost. It can be replayed from settings.

### 6.2 Large boards on a phone

An iPhone screen is about 390 pt wide. After the clue column and margins, roughly 355 pt is left for the board:

| Columns | Cell size | Verdict |
|---|---|---|
| 8 | ~44 pt | Very comfortable |
| 10 | ~35 pt | Comfortable (the reference's 10×10) |
| 12 | ~29 pt | Fine for dragging, tight for tapping |
| 14 | ~25 pt | Needs zoom |
| 15 | ~23 pt | Needs zoom |

Design decisions:

- **Use the tall screen.** Above 10 columns, levels grow **taller instead of wider** (10×12, 12×14, 12×16). A portrait phone has room for ~16 rows.
- **Cap width at 12 columns** for v1, so every board fits on screen without zooming.
- **Zoom is still available** (two-finger pinch/pan, double-tap to fit). With zoomed in, the **clue numbers stay pinned** to the screen edges so you can always read them.
- **Forgiving input**: dragging snaps to the nearest cell centre direction, and taps get a slightly larger invisible hit area than the visible cell.
- Wider boards (14×14, 15×15) with zoom-first play are a candidate for later packs (§14).

### 6.3 Level select (brainstorm)

The reference app has none: the home screen only shows "Level 297". Three options:

| Option | What it is | For | Against |
|---|---|---|---|
| **A · None** | Home shows only **Continue · Level N** | Simplest, focused, like the reference | No way to replay a level and beat your time; stars and best times have nowhere to live |
| **B · Simple level grid** ⭐ *recommended* | A screen with 5 pages (one per pack) of 20 numbered tiles. Each tile shows ✓, stars and best time. Levels unlock in order; solved ones can be replayed. | Makes the **time component meaningful** (replay to beat your best), cheap to build, clean | One extra screen |
| **C · Themed map** | Scrollable illustrated rail map with stations | Pretty | Lots of art for little gameplay value; leans towards "fluff" |

**Recommendation: B.** Home stays minimal ("Continue · Level N" is the big button), and a secondary **Levels** button opens the grid.

---

## 7. Level design and generation (the hard part)

Levels are **generated by a program, checked by two solvers, and graded automatically**. We never design them by hand.

### 7.1 What makes a valid level

1. A grid `W×H` (8 ≤ W ≤ 12, 8 ≤ H ≤ 16), an **entrance** and an **exit** on the border.
2. A single **simple path** between them (no revisits, no branches).
3. Row/column **clues** = the number of path cells per line (they follow directly from the path).
4. A small set of **given pieces**.
5. **Exactly one solution** with those clues and givens.
6. Solvable by **logic alone** at the intended difficulty (§7.4), with no guessing.

### 7.2 Generation pipeline (offline script, Node + TypeScript)

```
seed ─▶ 1. make path ─▶ 2. clues ─▶ 3. add givens until unique ─▶ 4. remove givens while still unique
     ─▶ 5. grade with rule solver ─▶ 6. quality filter ─▶ levels.json
```

1. **Make a path.** Pick entrance/exit border cells. Grow a random self-avoiding walk from the entrance with backtracking until it reaches the exit, steering towards a target **coverage of 35–60 %** of cells. Weights control how many turns versus straights it makes.
2. **Clues.** Count path cells per row/column.
3. **Make it unique.** Run the exact solver (§7.3). If there are ≥2 solutions, take a cell where two solutions differ and add the true piece there as a given. Repeat until exactly 1 solution.
4. **Minimise givens.** Try removing each given (random order). Keep the removal if the solution is still unique. Fewer givens make a harder, more elegant puzzle. Early levels keep a few extra givens on purpose.
5. **Grade.** Run the human-style rule solver (§7.4). Record which techniques it needed and how many steps. If it gets stuck (would need guessing), reject the level, or add a given and retry.
6. **Quality filter.** Reject boring levels: too many long straights, almost no turns, coverage too low/high, all clues identical, entrance and exit too close.

Output per level (JSON):

```json
{
  "id": "p2-014",
  "w": 10, "h": 12,
  "entry": { "r": 11, "c": 0, "side": "W" },
  "exit":  { "r": 0, "c": 6, "side": "N" },
  "rows": [3, 2, 4, 1, 5, 3, 2, 6, 4, 2, 3, 5],
  "cols": [4, 3, 5, 6, 2, 4, 7, 3, 4, 2],
  "givens": [{ "r": 2, "c": 3, "p": "SE" }, { "r": 5, "c": 5, "p": "H" }],
  "solution": "....SE H V ...",
  "difficulty": { "tier": 2, "score": 37, "techniques": ["fullLine", "deadEnd", "forced"] },
  "seed": 88231
}
```

Piece codes: `H` (W–E), `V` (N–S), `NE`, `NW`, `SE`, `SW` (named after the two sides they connect).

### 7.3 Exact solver (uniqueness checker)

Because the railway is one path that starts at the entrance, the exact solver can **walk the path cell by cell with depth-first search** and backtrack, pruning when:

- a row/column count would be exceeded,
- a row/column can no longer reach its count (not enough reachable cells left),
- a given piece's connections are violated,
- the exit can no longer be reached, or the cells that still need track are cut off (flood fill).

It stops as soon as it finds **2 solutions** (enough to know "not unique").

**Big boards (12×14, 12×16)** are where this can get slow: the number of possible routes grows very fast with size. Plan:

1. Build the DFS solver first. Measure it on 12×16 in M1.
2. If it's too slow, first **run the rule solver before the DFS**: it fills in most of the board by logic, so the DFS only has to search what's left. This usually makes a huge difference.
3. As a fallback, use a **SAT solver** (a general-purpose puzzle engine that runs in the browser/Node via WebAssembly) for the uniqueness check only.

Generation runs offline, so even a few seconds per level is fine.

### 7.4 Rule solver (difficulty grader + Smart Hint engine)

This solver works on the edge model from §4.1 and applies **human techniques**, easiest first, until nothing changes. The hardest technique it needed sets the level's tier. Smart Hint uses the same code: "first rule that fires on the player's current board".

| # | Technique | Explanation (also the hint text) | Tier |
|---|---|---|---|
| T1 | **Line is full** | Row/column already has its number of track cells → the rest are X | 1 |
| T2 | **Line needs all** | Remaining unknown cells = remaining needed → all are track | 1 |
| T3 | **Zero line** | A clue of 0 → whole line is X | 1 |
| T4 | **Dead end** (*"Only One Opening"*) | An unknown cell with fewer than 2 possible exits can't hold track → X | 1 |
| T5 | **Forced continuation** | A track end has only one possible way to go → extend it | 1 |
| T6 | **Border** | Track can't leave the grid except at entrance/exit | 1 |
| T7 | **Corner cell** | A track cell with exactly 2 possible exits must use both | 2 |
| T8 | **No loops** | Joining two ends of the same piece of track would close a loop → that edge is blocked | 2 |
| T9 | **No early finish** | Connecting entrance to exit before all clues are met is impossible | 2 |
| T10 | **Parity** | Any cut through the grid is crossed an odd/even number of times depending on which side entrance and exit are on | 3 |
| T11 | **Line budget** | A row's remaining count forces a segment to turn (or not) | 3 |
| T12 | **Short look-ahead** | "If this were track, a clue would break in 1–2 steps" → so it's X | 4 (only a few levels in pack 5) |

Difficulty score = weighted sum of technique uses + a bonus for how often the solver had no easy move. Packs pick levels by **tier + score range + size**, so difficulty rises smoothly.

### 7.5 Tooling for level work

- `npm run gen -- --size 12x14 --tier 3 --count 200` produces candidates.
- **Level lab page** (dev only, deployed to a hidden URL so you can use it on your phone): view any generated level, step through the rule solver move by move, see the techniques used, approve or reject, and set the order of the 100 levels.
- **Automated tests** check every shipped level: unique, rule-solvable at its tier, clues match the solution, entrance and exit on the border.

### 7.6 Risks and mitigations

| Risk | Mitigation |
|---|---|
| Generated levels feel samey | Quality filter + tuning knobs (coverage, turn ratio, entrance/exit placement) + a curation pass in the Level lab |
| Rule solver misses a technique players use, so grades are off | Playtest; add techniques over time; difficulty is tunable data, not code |
| Hard levels need guessing | Rejected automatically in step 5 |
| Uniqueness check too slow on 12×16 | Rule-solver-first, then SAT fallback (§7.3); everything runs offline |
| Big boards too fiddly on a phone | Width cap 12, taller boards, zoom, forgiving hit areas (§6.2); playtest in M2 |

---

## 8. Screens and flow

```
Splash ─▶ Home ─▶ Game ─▶ Finish animation ─▶ Stats ─▶ Next level (Game)
            │        └─▶ Pause sheet (resume · restart · settings · home)
            ├─▶ Levels (grid, if option B)
            ├─▶ Your stats
            └─▶ Settings
```

| Screen | Contents |
|---|---|
| **Splash** | Logo animates in (rails draw left → right, sleepers drop in) and fades into Home. Under 1.5 s. |
| **Home** | Bracks logo (animated rails underline), big **Continue · Level N** button, **Levels** button, ticket + star counters, settings cog. Clean and typographic, with no characters. |
| **Levels** | §6.3 option B: 5 pack pages × 20 tiles (✓, stars, best time). |
| **Game** | Top bar: back · Level N · timer · settings. Second row: hearts · progress bar. Board with clues. Under the board: tool toggle + Undo. Bottom: Smart Hint 💡 and Reveal 🔍 with ticket costs. |
| **Level stats** | §9.4: short stats card + **Next level**. |
| **Your stats** | Overall: levels solved, total stars, 3-star rate, total play time, average time per size, hints used. |
| **Settings** | Show timer, assist auto-X, reduced motion, dark mode (auto/light/dark), haptics (Android only), replay tutorial, reset progress (with confirm). |

---

## 9. Visual design and animation

### 9.1 Art direction

- **Original style**: soft, rounded, warm "toy railway". Clean board, chunky wooden sleepers, dark steel rails. Subtle paper texture in the backdrop.
- **No mascot, no characters, no trains as figures.** The track itself is the hero.
- **Palette**: light warm grey board, cream cells, wood brown `#C98A4B` sleepers, navy rails `#1F2A44`, success green `#3BB273`, mistake red `#E5484D`, accent signal yellow `#FFC531`. Each pack tints the backdrop and accents.
- **Typography**: rounded, friendly sans (e.g. *Nunito* or *Baloo 2*), self-hosted. Tabular figures for clues, timer and score.
- **Dark mode**: "night railway" palette (deep blue board, warm lamp glow on sleepers).
- All graphics are **SVG**, so they stay sharp at every size and are small to download.

### 9.2 Micro-animations (in game)

| Event | Animation | Duration |
|---|---|---|
| Lay track | Rails draw along the drag (stroke animation); sleepers drop in one by one with a small spring | 120–200 ms |
| Piece completes (2 edges) | Gentle scale bounce 1.0 → 1.06 → 1.0 | 150 ms |
| Mark X | X strokes draw in quickly | 100 ms |
| Clue satisfied | Number pops, turns green, small ✓ sparkle | 250 ms |
| Line full | Faint shimmer sweeps along the row/column | 400 ms |
| Mistake | Cell shakes, red mark flashes then fades, heart cracks and falls, faint red edge vignette | 400 ms |
| Score | `+40` floats up from the cell and fades; the score counter rolls up | 600 ms |
| Combo | Combo word scales in with an overshoot above the board, colour escalates with the tier | 700 ms |
| Progress | Bar fills smoothly with a soft highlight sweep | — |
| Smart Hint | Board dims except the highlighted cells, which pulse; the card slides up from the bottom | 300 ms |

### 9.3 Finish animation (signature moment)

1. Last piece snaps → the timer freezes and briefly pulses; every clue flashes green (300 ms).
2. **Light runs along the route**: a warm glow travels from the entrance to the exit. Each sleeper lights up as it passes and then settles to a soft gold, and a small counter ticks up the number of pieces. Speed scales with route length (~1.5–2.5 s). **Tap to skip.**
3. The X cells fade back so the finished route stands out on its own for a beat (300 ms).
4. The board shrinks up and the stats card slides in from below (§9.4).

No banners, characters or confetti: the finished track is the reward.

### 9.4 Level stats page

A short card, readable in about 3 seconds:

```
            Level 37 · 10×12
              ★ ★ ☆

              3:42          ← big
         New best!  (or: Best 3:10)

   Mistakes   Hints    Pieces    Best combo
     1/3        0        58         ×6

            Score 4 120

      ┌──────────────────────────┐
      │        Next level  →      │   ← big primary button
      └──────────────────────────┘
          Replay      Levels
```

- Numbers **count up** quickly (300 ms each, staggered); stars pop in one at a time.
- **New best!** badge only appears when replaying and beating a previous time.
- Tickets earned (if any) fly from the stars to the ticket counter.
- On the last level of a pack: a "Pack complete" line with the pack's total time and stars, plus the +3 ticket bonus.

### 9.5 Screen transitions

- **Home → Game**: the Continue button expands into the board (shared-element style). Cells cascade in diagonally, clues fade in afterwards.
- **Stats → Next level**: the stats card slides away left; the new board builds in from the right with the cell cascade.
- **Levels → Game**: the tapped tile zooms into the board.
- Sheets and dialogs: slide up with a spring; backdrop blur.
- **Reduced motion** (OS setting or in-app): replace movement with short fades and skip the light run (show the final state).

### 9.6 Sound and haptics

- **No sound or music in v1.** The code keeps a small "feedback" hook per event, so sound can be added later without rework.
- Haptics: Android browsers only (Vibration API). iOS Safari doesn't support web haptics.

---

## 10. Technical design

| Area | Choice | Why |
|---|---|---|
| Language | **TypeScript** | One language for game, generator and tests |
| Build | **Vite** | Fast dev server, simple static build |
| UI | **React** + **Motion** (Framer Motion) | Springs, layout and shared-element transitions with little code |
| Board | **SVG** rendered by React, with a zoom/pan wrapper | Crisp, easy to animate rails (stroke-dash) and the light run |
| State | Plain reducer + small store (e.g. Zustand) | Undo = history of actions |
| Storage | `localStorage` (versioned JSON) | Progress, stars, times, tickets, settings, in-progress board |
| PWA | `vite-plugin-pwa` (manifest + service worker) | Install to home screen, offline play |
| Tests | **Vitest**; Playwright for a few end-to-end checks | Engine, solvers, every shipped level, main flows |
| Hosting | **GitHub Pages** via GitHub Actions | Free; deploys on every merge to `main` |

**Code layout**

```
/src
  /engine      pure TS: board model, rules, move validation, scoring, timer (no UI)
  /solver      exact solver + rule solver (used by game hints AND generator)
  /ui          React screens and components
  /board       SVG board, pieces, gestures, zoom
  /fx          light run, particles
  /data        levels.json (generated), config.ts (tunable numbers)
/tools
  generate.ts  level generator CLI
  lab/         Level lab dev page
/tests
```

The **engine and solver have no UI dependencies**, so the game, the generator and the tests share the same rules.

**Performance targets**: 60 fps during drag and animations on an iPhone 12 or newer, also on 12×16 boards · first load under 2 s on 4G · app download under 1.5 MB.

**Accessibility**: colour is never the only signal (green clues also get ✓, mistakes also shake), forgiving hit areas, reduced motion support, sufficient contrast in both themes.

---

## 11. Saved data

```ts
{
  version: 1,
  levels: { [id]: { solved: boolean, stars: 0-3, bestTimeMs: number, bestScore: number } },
  tickets: number,
  current: { levelId, edges, xs, hearts, score, elapsedMs, history } | null,  // resume mid-level
  settings: { showTimer, autoX, reducedMotion, theme, haptics },
  stats: { solved, threeStars, totalTimeMs, trackLaid, hintsUsed, bestCombo }
}
```

---

## 12. Milestones

| # | Milestone | Done when |
|---|---|---|
| **M0** | Project setup | Vite + TS + React repo, CI, deploy to GitHub Pages, empty app online and openable on your iPhone |
| **M1** | **Engine + solvers + generator** (riskiest, so first) | Generates unique, graded levels from 8×8 to 12×16 in acceptable time; Level lab shows the rule solver step by step; tests green |
| **M2** | Playable board | Draw track, X, piece tray, undo, hearts, timer, clue states, zoom, win detection (plain visuals); **playtest gestures on 12×16 on the phone** |
| **M3** | Look and feel | Art direction, all micro-animations, light-run finish, stats page, transitions |
| **M4** | Game loop | Home, levels grid, stars, tickets, Smart Hint + Reveal, tutorial, settings, saving, PWA install |
| **M5** | Content and tuning | 100 curated levels, difficulty curve, playtest, balance numbers |
| **M6** | Release v1 | Polished, offline, installed on your phone |

---

## 13. Future ideas (not in v1)

- **Daily puzzle + streak**: one seeded level per day (no server needed), streak counter, week calendar.
- **Endless mode**: generate levels on the device at a chosen size and difficulty.
- **Sound**: soft SFX (track click, clue chime) as an option.
- **More packs** beyond level 100, including wider zoom-first boards (14×14, 15×15).
- **New mechanics** for later packs (each needs solver support):
  - *Stations*: cells the route must pass through.
  - *Crossings*: a + piece where the route crosses itself.
  - *Rocks / tunnels*: blocked cells; tunnel pairs.
  - *Two routes*: two separate railways with their own entrances.
- Purist mode (no instant checking).
- Track style themes unlocked with stars.
- Native iOS port, if wanted.

---

## 14. Open questions

1. **Level select**: go with option B (simple level grid), or A (none)?
2. **Timer in game**: visible by default, or hidden by default and only shown on the stats page?
3. **Gesture scheme**: confirm after the M2 playtest (drag = track, tap = X versus an explicit tool toggle).
4. **Max size**: is 12×16 big enough for level 100, or do you want wider boards with zoom in v1?
5. **Auto-X assist**: default off (more puzzle) or on (less tedium) for pack 1?

---

## 15. Workflow (cloud-first)

- All work happens in **Claude Code on the web** (cloud sessions on the GitHub repo); nothing needs to run on this Mac.
- Each task runs on its own branch and is delivered as a **pull request**. You review on GitHub (also works on your phone) and merge.
- Every merge to `main` deploys to **GitHub Pages**, so you can play the latest build on your iPhone right away.
- The two reference videos stay local and out of the repo; this spec contains everything needed from them.
