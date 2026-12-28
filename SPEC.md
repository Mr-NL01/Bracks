# Bracks: Game Specification

> **Bracks** (tracks + Bram) is a relaxing logic puzzle about laying a railway. The player uses number clues to work out where the track runs.
>
> Status: **version 1.0**, all 21 steps of [PLAN.md](PLAN.md); last checked against the game on 2026-12-25 · Repo: `github.com/Mr-NL01/Bracks` · Address: `brackss.netlify.app`

This file says what the game **is now**. Parts that are planned but not built yet say so, with their step. Why something changed is in the decisions log (§14).

---

## 1. Summary

| | |
|---|---|
| **Genre** | Logic puzzle ("train tracks" family), single player |
| **Platform** | Web app / PWA: plays in the browser and installs to the iPhone home screen, works offline |
| **Orientation** | Portrait only on phones; also works on tablet and desktop, in both directions: the bars, the cards and the landscape stay in a column of at most 640 px, and cells are at most 60 px. An iPhone app can't lock its direction, so a phone on its side shows "Turn your phone upright" and the clock stops |
| **Language** | English only |
| **Session length** | About 1 to 12 minutes per level (6×6 → 12×16) |
| **Business model** | None: no ads, no shop, no accounts |
| **Audio** | None in v1 |
| **Not included** | Multiplayer, leaderboards, fake social stats ("68% of players…"), ads, mascots |
| **Endless mode** | New levels generated on the phone, in the size and difficulty you choose (§6.4) |
| **Daily puzzle** | A new one every day, each day of the week its own kind, with a streak (§6.5) |
| **Later** | Bridge levels and portal levels (planned: PLAN steps 23 and 24), sound (§13) |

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
- **Smart Hint**: highlights cells and names a logic rule, e.g. *"Only One Opening: this tile has only one opening, no tracks can be placed here."*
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
- 1 track edge → **stub**: track up to the middle of the cell (no `?` next to it, removed after the step 8 playtest)
- 2 track edges → **full piece** (straight or curve)
- "Place Track" `?` tile → cell marked *has track, shape unknown*

This model makes partial knowledge natural ("I know the track goes up from here, but not where it comes from"), and the hint solver uses the same model (§7.4).

### 4.2 Controls

There are no modes or tool buttons. **Where your finger starts decides what happens.**

| Gesture | Starts on… | Result |
|---|---|---|
| **Tap** (once) | empty cell | **X** |
| **Tap** (once) | X | clears the X (back to empty) |
| **Double tap** | empty cell or X | **track, direction unknown** (`?` tile) |
| **Slide** | empty cell | **chain of X** across every *empty* cell the finger passes (cells with track or X are skipped, never overwritten) |
| **Slide** | X, or an empty cell straight onto an X | **clears** every X the finger passes, the first one too |
| **Slide** | any cell with track (given piece, `?` tile, stub, full piece, entrance/exit) | **lays track** along the finger's path: each step into a neighbouring cell connects the two cells. Sliding straight along a row of 10 completes it in one motion. |
| **Two-finger pinch / drag** | anywhere | zoom and pan (large boards, §6.2) |
| **Undo** button | anywhere | steps back one action (a whole slide counts as one action) |

Details that matter:

- **Single vs double tap**: after a single tap the X appears *immediately* on screen, and stays unless a second tap arrives within the double-tap window (~250 ms); then it turns into a `?` track instead.
- **Slides are checked step by step.** A track slide **fills and connects every cell it enters**, also when the solution connects them another way: the game never tells that a connection is wrong (§4.3). One slide can fill a whole row or column this way. Only when the next cell has no track at all, the slide stops, one heart is lost, and everything laid before it stays. X chains are never checked (§4.3).
- **Diagonal or jittery movement**: the finger's path is turned into a clean chain of neighbouring cells (it snaps to the nearest cell-centre direction), so a slightly wobbly swipe still lays a straight line.
- **Changing connections**: slide through a piece again and it takes the shape of the finger's path; the connection that no longer fits is let go, and its cells stay track. Starting on a complete piece, the side with the shortest stretch of track is let go. A **double tap on track** takes away all connections of that cell. Given pieces, the entrance and the exit never change.
- **Sliding back** over the last cell takes nothing away; use Undo. (It did until the step 8 playtest.) Turning off somewhere else after sliding back does replace the connection.
- **A track slide may start on any piece**, not only at a loose end: follow the track, or cut the corner, and it goes on from the loose end. A piece that is already complete never gets a third side.
- **Track never runs over an X**: the slide waits in the cell before it, and goes on once the finger is back there. Tap the X first to clear it.
- **Given pieces** in the way don't stop a slide that goes straight on: it passes over them and fills what lies behind, starting with a `?`. To change or pass a complete piece, the finger has to reach about the middle of the next cell, so shooting a little past a loose end does nothing. But a finger that goes on from that piece into yet another cell with track did mean it: the piece takes its shape after all, also when the finger cuts the corner. So one swipe can open a closed ring and take it into the track. A slide that started on a piece only turns off into an unknown cell if it starts on that very piece, because the finger may be cutting a corner.
- **A second finger** right at the start of a slide means zoom: the slide is taken back. The first 70 ms of a slide wait for this, so a pinch never costs a heart.
- **Tuning**: double-tap time, how far a slide must enter the next cell and extra help with straight lines. Defaults in `src/data/config.ts`; adjustable on the phone with the **Tune** button on the debug game board.
- **No erase tool is needed**: wrong track is never placed (instant checking, §4.3), so every cell with track is right (its connections may not be), and a tap clears an X. Undo exists for comfort.
- **Changing a `?` tile** into a specific piece happens by sliding track out of it. Its shape fills in once both connections are known.

### 4.3 Mistakes and hearts

- Each level starts with **3 hearts**.
- **Only track in a cell without track costs a heart**, by a slide or a double tap. It is **rejected**: the wrong piece shakes in red, one heart breaks and the cell **becomes an X**. Undo never brings a heart back.
- **Connections are never checked.** Two track cells can be connected in a way that isn't in the solution. It costs nothing and the game doesn't tell; the player finds out from the clues and the route, and changes it (§4.2).
- **X marks are the player's own notes** and are never checked: a wrong one costs nothing, and the game doesn't tell. That is also why X marks give no points and don't count for the progress bar.
- Not a mistake, just not possible: track onto an X, or a change to a given piece.
- At 0 hearts the **Out of hearts** dialog offers two buttons, without any explanation:
  - **Retry**: clean board, hearts restored, timer reset.
  - **Keep going** for **10 tickets**: board kept, hearts restored, timer goes on. (Three mistakes already mean ★ at most, §4.6.) With fewer than 10 tickets the button is off and shows how many you have, as *8/10*. It costs 10 tickets again each time the hearts run out.
- In levels 1–3 the hearts come back by themselves (§6.1).
- Setting **Purist mode** (later, optional): no instant checking, just a "Check" button. Not in v1.

### 4.4 Time

- The timer **starts at your first move** (not when the board appears) and **stops when the last piece is placed**.
- It **pauses** when the pause menu is open, while you choose, read or place a hint, when the app goes to the background, or when the phone is on its side.
- The timer is **always shown at the top of the game screen** (`mm:ss`, tabular figures so it doesn't jitter).
- It also stands still while the Out of hearts dialog is open. That dialog is in the middle of the screen, with the rest a bit darker.
- Time doesn't affect stars. It's a personal record to beat on replay.

### 4.5 Feedback while solving

- **Clue states**: neutral → **green** with a small pop when exactly satisfied → **red** if the line has too many track cells (can't happen in normal play, because a wrong `?` is refused too; kept for a possible Purist mode). A line under the number also marks a clue with too many.
- **Progress bar**: percentage of the track laid (a loose end or `?` counts for half), from 0 at the start of the level. The level is solved when the whole route is laid, with or without X, and the bar then jumps to 100 %. With all cells laid but wrong connections, it stops at 99 %.
- **All track cells found**: as soon as every track cell is on the board but the route isn't connected yet, a text above the board says *All track cells found! Now connect them.* It is in the middle of the free space there: two big lines on a small board, one line on a big one. It fades and rises in gently, a light glides over it every 4 seconds, and it stays until the level is solved. It makes way while you read a Smart Hint.
- **Score**: each new track cell gives points. Quick consecutive correct moves (within ~2.5 s) build a **combo**: ×1 → ×2 → … The combo word appears briefly above the board:
  *Nice → Smooth → On Track! → Full Steam! → Express! → Bullet Train!*
  As built: 10 points per track cell, times the combo (×7 at most). A slide counts as one move, a mistake ends the combo, and every cell scores once per game, so undo and redo earn nothing.
- **No auto-fill**: the game never places X cells for you. Marking them is part of the puzzle.

### 4.6 Stars and tickets

| Stars | Requirement |
|---|---|
| ★★★ | Solved with **no mistakes and no hints** |
| ★★ | Solved with at most 1 mistake **or** 1 hint |
| ★ | Solved |

- Your **best stars, best time and best score per level** are saved. Replaying can improve them.
- **Tickets 🎟** pay for hints (1 each, §5) and for keeping going without hearts (10, §4.3):
  - Start with **5 tickets**.
  - Earn **+1 ticket for every 3 new stars** (stars counted once per level, at your best result).
  - **+3 tickets bonus** for solving all 25 levels of a page: a part of the Journey, or one difficulty of a size.
  - Stars from Endless (§6.4) and the daily puzzles (§6.5) count as well, so there is always a way to get more.
  - All numbers live in `TICKETS` in `src/data/config.ts`, so they are easy to tune.

---

## 5. Hints

| Hint | Cost | What it does |
|---|---|---|
| **Smart Hint** 💡 | 1 🎟 | The rule solver finds the **easiest next deduction** from the current board, dims the rest of the board, highlights the cells involved, and shows a card with the rule name and a one-line explanation. Tap **Apply** to make the move, or **Got it** to do it yourself. |
| **Reveal** 🔍 | 1 🎟 | Tap a cell: its true content (piece or X) is placed. |

Because X marks and connections can be wrong (§4.3), a hint first looks for a wrong one and points that out, before it looks for a next step.

Smart Hint card example:

> **Line needs all**: Row 4 still needs 2 track cells and has exactly 2 open cells left. They must all be track.

Using a hint counts against stars (§4.6).

As built in step 13:
- The **Hint** button shows how many tickets you have and opens a choice between the two. The ticket is only taken once you pick one, so opening it by accident costs nothing. Closing a Smart Hint and opening it again on the same board is free.
- A hint about something wrong shows all wrong X marks and connections at once; Apply takes them away.
- A row or column with a **green number** is full, which the player can already see. A hint never costs a ticket just to say that. When a step needs those empty cells, they are shown as grey crosses, with a short note. Apply doesn't place them.
- Small steps of the same kind are one hint: all cells with only one opening, or track that can go only one way for a few cells in a row.
- **Reveal** works on empty cells, `?` tiles and loose ends. An X or a whole piece can't be picked, because "nothing to do here" would tell for free that it is right.
- Undo takes back what a hint placed, but not the ticket or its effect on the stars. Cells a hint fills in give no points.

---

## 6. Levels

### 6.1 The 1,100 levels

| Group | Packs | Levels |
|---|---|---|
| **Journey** | Meadow, Valley, Harbour, Night | 100 in total: a bit of everything, from easy to hard |
| **Square** | 8×8, 9×9, 10×10, 11×11, 12×12 | 100 each: 25 Easy, Medium, Hard and Expert |
| **Tall** | 8×12, 10×12, 10×14, 12×14, 12×16 | 100 each: 25 Easy, Medium, Hard and Expert |

**The packs per size** (step 19)
- Easy, Medium, Hard and Expert are tier 1 to 4 of the solver (§7.4). Within a difficulty the score rises from the first to the last level.
- `npm run packs` makes them. For every size and difficulty it makes 40 good levels and keeps the 25 with the fewest and best spread given pieces. It takes about 20 minutes.
- They are stored as one short line of text each (`src/engine/packed.ts`), about 100 KB in total, so the app still opens quickly.
- A test checks all 1,000: valid, one solution, the right difficulty, no guessing, not dull, and none twice (also not mirrored or turned, or in the Journey).

**The Journey** comes in **4 parts of 25**. Each part is one page of the level grid (§6.3), has its own accent colour, and is a clear step up in size and logic. Size makes a level *longer*; the technique tier (§7.4) makes it *harder*. Both rise together, with a few easier "breather" levels in each part.

| Part | Levels | Grid sizes | Techniques (§7.4) |
|---|---|---|---|
| 1 · Meadow | 1–25 | 8×8 → 9×9 → 10×10 | Tier 1 (levels 1–3 are the tutorial) |
| 2 · Valley | 26–50 | 10×10 → 10×12 | Tier 1–2 |
| 3 · Harbour | 51–75 | 12×12 → 12×14 | Tier 2–3 |
| 4 · Night | 76–100 | 12×14 → 12×16 | Tier 3 (a few tier 4) |

As built (step 17):
- Every place in the Journey asks for a size, a tier and a difficulty score (§7.4), and `npm run levels` gives it the best fitting level of the pool. Levels approved in the Level lab go first; many given pieces, or given pieces in one clump or on one side of the board, count against a level.
- Within a part the score rises steadily, and its last level is the hardest. From part 2 on, every fifth level is a breather with an easier tier (in part 4 even a big tier 1 board). A new size may start a bit easier than the last level before it.
- 8 of the 100 levels need tier 4, all in part 4.
- To swap a level: reject it in `src/data/picks.json`, or approve another one, then run `npm run pool` and `npm run levels`. A test checks all 100: valid, one solution according to two different solvers, no guessing, and the climb.

**Tutorial (levels 1–3, 8×8)**: interactive overlays show each gesture (tap = X, double tap = track, slide from track = lay track, slide from empty = chain of X) and one rule per level. Hearts never run out. It can be replayed from settings.

As built (step 14):
- Each level starts with a few steps: the board gets darker except where to look, a finger shows the move over and over, and a short text below the board says why. Only that move works; a slide sticks to its path and is taken back if it stops halfway. After the steps the player finishes the level alone.
- Level 1: what the numbers mean, tap, slide of X, slide of track. Level 2: a 0, a line that needs every cell that is left, double tap, laying a corner. Level 3: every piece needs two openings, changing connections, hearts, hints.
- The steps lay part of the track, so the levels got no extra given pieces.
- Mistakes in levels 1–3 cost a heart as always, but when the last one is gone you get three new ones, without a dialog. Hints there never cost a ticket, so everyone starts level 4 with at least 5 tickets. Mistakes and hints do count for the stars.
- **Help for a stuck player** (step 19 playtest): after the steps, 15 seconds without a move lights up the row, column or cell to look at, and says so above the board. After 30 seconds the finger shows the move, with a short reason. The rest of the board stays bright and can be used; any move takes the help away, and the wait starts again. The player always makes the move: 12 to 16 hints in a row solve such a level, so otherwise waiting would finish it.
  - It is free: no ticket, and it doesn't count for the stars, because the player didn't ask for it.
  - It looks at the player's own board, like a Smart Hint, but it first has the player cross off the rest of a line with a green number when the next step depends on it. The logic is in `src/board/coach.ts`, the texts and times in `src/data/tutorial.ts` and `GUIDE` in `src/data/config.ts`.
  - Not in a level that is solved already (except when playing the tutorial again), and not after "Skip tutorial". It waits while the game is paused or a hint is open.
- "Skip tutorial" skips it in all three levels. Players who already played a level don't get its steps, unless they choose "Play the tutorial again" in Settings.
- The texts and steps are in `src/data/tutorial.ts` and belong to exactly these three levels: another level there needs new steps. A test guards this.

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
- **Cap width at 12 columns** for v1, so every board fits on screen without zooming. **12×16 is the maximum size** (confirmed).
- **Zoom is still available** (two-finger pinch/pan; a small **Fit** button appears while zoomed in and shows the whole board again). When zoomed in, the **clue numbers stay pinned** to the screen edges so you can always read them.
- **Forgiving input**: dragging snaps to the nearest cell centre direction, and taps get a slightly larger invisible hit area than the visible cell.
- Wider boards (14×14, 15×15) with zoom-first play are a candidate for later packs (§13).

### 6.3 Level select

- Home stays minimal: first the card of the **daily puzzle** (§6.5), then the button to the levels, and below it **Levels**, **Endless** (§6.4) and **Your stats**.
- The button to the levels says what it does: **Continue** for an unfinished level, **Next level** for a new one. It is the big coloured button once the daily puzzle of today is solved. Only one button on Home ever says *Play*.
- It goes on with the level you opened last, in any pack, until it is solved. Then it is the next one on that page, then the next page, then the next pack in the menu. Every unfinished level is kept, so opening another one loses nothing.
- **Levels** opens the level menu: a row per pack with its name, a bar, and how many levels are solved (*31 / 100*). The four parts of the Journey each have a row of their own.
- A row opens the pack: **4 pages, each a 5 × 5 grid of 25 tiles**. Swipe, or tap a name at the top: Easy, Medium, Hard, Expert, or the parts of the Journey. The stars of that page are in the corner (*61/75 ★*).
- Each tile shows the level number, its stars and its best time. Solved tiles can be replayed. **Every page is open from the start**; the levels on it unlock in order. The next one pulses, later ones are dimmed with a small lock.
- A pack opens on the page of the level you played last, or else on a page that was started. Going back from a level shows the page of that level.
- During a level, the size and the difficulty are below its number (*10×12 · Hard*).

### 6.4 Endless mode

Besides the fixed levels, the game makes new levels on the phone with the same generator (§7.2), one after another.

- **Endless** on the Home screen opens the choice: one of the **10 sizes** of the level menu and **Easy, Medium, Hard or Expert**, with a small picture of the board and the landscape that belong to it. The choice is remembered; it starts at 10×10 and Easy. **Play** starts a level.
- With an unfinished level, the big button is **Continue**, and **New level** below it takes its place. Continue also works after choosing another kind of level.
- The difficulty is the same as in the packs (§6.1): Easy to Expert are tier 1 to 4 of the solver (§7.4), and every level needs a step of exactly that tier. The level shows its size and difficulty, and has the colour and landscape of that part of the Journey.
- It plays like any other level: timer, hearts, hints, stars and the stats card. Every level is checked the same way as the fixed ones: one solution, solvable by logic alone, and only with steps that Smart Hints can explain.
- **Stars earn tickets** together with those of other levels (§4.6), but don't count in the number of stars on Home. Playing the same level again only counts for what is better.
- Your stats shows the levels solved, the stars, and the best time for every size and difficulty.
- **Advanced** has the sliders of the generator: track on the board (coverage, 30 to 50 % at least; the most is 15 % higher), straightness, longest straight and extra given pieces. They count for every size and difficulty. A dot next to Advanced shows that something is changed; **Reset to defaults** puts back the values of PLAN step 3 (40 to 55 %, 35 %, 7 cells, none). With extra given pieces, a level can become easier than chosen; it then shows its real difficulty.
- **Change level**, in the pause menu and on the stats card, goes back to the choice.

As built (steps 16 and 20):

- The next level is made while you choose or play, so **Play** and **Next level** mostly start at once. On a test computer most levels take less than half a second, and the biggest and hardest ones a few seconds. After 8 seconds the best level so far is good enough (`ENDLESS` in `src/data/config.ts`).
- Levels that turn out dull (§7.2 step 6) are made again, unless the sliders ask for it, such as many straights.

### 6.5 Daily puzzle

One puzzle for every date, from **1 December 2026** on, the same for everyone. It is there without internet, because all of them are made in advance and are part of the app.

**The week**: every day has its own kind of level, with its own settings for the generator, so it is something else than the other levels. It gets harder towards Sunday.

| Day | Kind | What is special | Size | Difficulty |
|---|---|---|---|---|
| Monday | Quick start | small, to warm up | 6×6, 7×7 | Easy |
| Tuesday | Winding road | curves everywhere | 8×8, 9×9 | Easy |
| Wednesday | Full house | track on at least 80 % of the board | 8×8 | Medium |
| Thursday | Express line | straights of 7 cells and longer | 10×10, 9×12 | Medium |
| Friday | Blank map | no given pieces | 8×8, 9×9, 8×10 | Medium |
| Saturday | Long haul | a big board | 10×12 | Medium |
| Sunday | Brain teaser | the hardest of the week | 9×9, 10×10 | Hard |

- Nothing bigger than 10×12 and no Expert, so everyone in the family can keep a streak.
- It plays like any other level: timer, hearts, hints, stars and the stats card. **The stars earn tickets** (§4.6), but don't count in the number of stars on Home.

**The streak**
- A puzzle counts for the streak only when it is solved **on its own date**, by the date of the phone. When midnight comes while you play, it still counts.
- Mistakes, hints and starting over don't matter for the streak. A day without a solved puzzle ends it; the best streak is kept.
- **Every older puzzle can still be played** and earns stars, but doesn't change the streak. Later dates are closed.

**On Home**: a card with the kind, the size, the streak, the days of this week, and a wide **Play** button (**Resume** with the time when it was started). The flame is grey until the puzzle of today is solved. After that the button is gone, and the card shows the stars and how long until the next one. New players first see level 1; the card comes when the tutorial is done or skipped, or after three solved levels. Until then *Daily puzzle* is a button like the others.

**The calendar** opens by tapping the card: the streak, the best streak, how many are solved, and a page per month. A flame is a puzzle solved on its date, a tick one solved later. Tap a date to see its puzzle and play it.

As built (step 21):
- The kinds are recipes in `src/data/dailyKinds.ts`: sizes, difficulty score, generator settings, and what a level needs to be a good example. A new kind, or another week, only needs a recipe there.
- `npm run daily` makes the levels, a few minutes for a year, and `npm run daily -- --to 2028-12-31` adds a year. There are puzzles up to and including 31 December 2027. After the last one, Home shows only the button to the calendar, and the streak stays as it was.
- No puzzle is the same as another one or as any of the 1,100 levels, also not mirrored or turned, and at most 70 % of its route is the same as that of any other level. A test checks all of them, like the other levels.

---

## 7. Level design and generation (the hard part)

Levels are **generated by a program, checked by two solvers, and graded automatically**. We never design them by hand.

### 7.1 What makes a valid level

1. A grid `W×H` (6 ≤ W ≤ 12, 6 ≤ H ≤ 16; smaller than 8 only in the daily puzzle), an **entrance** and an **exit** on the border.
2. A single **simple path** between them (no revisits, no branches).
3. Row/column **clues** = the number of path cells per line (they follow directly from the path).
4. A small set of **given pieces**.
5. **Exactly one solution** with those clues and givens.
6. Solvable by **logic alone** at the intended difficulty (§7.4), with no guessing.

### 7.2 Generation pipeline (offline script, Node + TypeScript)

```
seed ─▶ 1. make path ─▶ 2. clues ─▶ 3. add givens until unique ─▶ 4. remove givens while still unique
     ─▶ 5. grade with rule solver ─▶ 6. quality filter ─▶ pool.json ─▶ npm run levels ─▶ levels.json
```

1. **Make a path.** Pick entrance/exit border cells. Grow a random self-avoiding walk from the entrance with backtracking until it reaches the exit, steering towards a target **coverage of 35–60 %** of cells. Weights control how many turns versus straights it makes.
2. **Clues.** Count path cells per row/column.
3. **Make it unique.** Run the logic solver (§7.3) without guessing. Where it gets stuck, add the true piece of an undecided cell as a given. Repeat until logic alone decides every cell. This also proves there is exactly 1 solution, and that it can be reached by reasoning (§7.1 point 6).
4. **Minimise givens.** Try removing each given (random order). Keep the removal if logic alone still solves the level. Fewer givens make a harder, more elegant puzzle. Early levels keep a few extra givens on purpose.
5. **Grade.** Run the human-style rule solver (§7.4). Record which techniques it needed and how many steps. If it gets stuck (would need guessing), reject the level, or add a given and retry.
6. **Quality filter.** Reject boring levels: too many long straights, almost no turns, coverage too low/high, all clues identical, entrance and exit too close, or **more than 1 empty line** (a row or column with a 0; the route maker already guarantees this), or **more than 11 % of all cells given** (it looks half finished when you open it), or **less than 34 % of all cells left to lay track in** (too little to do). The daily puzzles leave out some of these rules on purpose: a level that is almost full or has very long straights is just what that day is about (§6.5).

Output per level (JSON):

```json
{
  "id": "10x12-88231",
  "w": 10, "h": 12,
  "entry": { "r": 11, "c": 0, "side": "W" },
  "exit":  { "r": 0, "c": 6, "side": "N" },
  "rows": [3, 2, 4, 1, 5, 3, 2, 6, 4, 2, 3, 5],
  "cols": [4, 3, 5, 6, 2, 4, 7, 3, 4, 2],
  "givens": [{ "r": 2, "c": 3, "p": "SE" }, { "r": 5, "c": 5, "p": "H" }],
  "solution": ". . SE H H SW . . . . / . . V . . V . . . . / …",
  "difficulty": { "tier": 2, "score": 37, "techniques": ["fullLine", "deadEnd", "forced"] },
  "seed": 88231
}
```

Piece codes: `H` (W–E), `V` (N–S), `NE`, `NW`, `SE`, `SW` (named after the two sides they connect).

`solution` format: rows from top to bottom separated by ` / `, cells from left to right separated by a space, `.` for a cell without track. `entry` and `exit` give the border cell plus the side that faces outside the grid. Rows and columns count from 0 at the top left.

### 7.3 Exact solver (uniqueness checker)

Because the railway is one path that starts at the entrance, the exact solver can **walk the path cell by cell with depth-first search** and backtrack, pruning when:

- a row/column count would be exceeded,
- a row/column can no longer reach its count (not enough reachable cells left),
- a given piece's connections are violated,
- the exit can no longer be reached, or the cells that still need track are cut off (flood fill).

It stops as soon as it finds **2 solutions** (enough to know "not unique").

**Big boards (12×14, 12×16)** are where this can get slow: the number of possible routes grows very fast with size. That is why logic goes first.

**Measured in step 3**: the plain route-walking search took about 20 s per 10×12 level and was far too slow for 12×16. So the solver first applies logic (line full / needs all, dead ends, forced continuations, no loops, no early finish, parity, connectivity, plus a one-step look-ahead) and only guesses when that gets stuck. The generator only accepts levels that this logic solves completely without guessing, which needs no search at all. Result: about 1 s per 12×16 level, 0.1 s per 10×12 level. The full search is kept to double-check finished levels in tests and in the command-line generator.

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
| T12 | **Short look-ahead** | "If this were track, a clue would break in 1–2 steps" → so it's X | 4 (Expert, and a few levels at the end of the Journey) |

Difficulty score = weighted sum of technique uses + a bonus for how often the solver had no easy move. Packs pick levels by **tier + score range + size**, so difficulty rises smoothly.

**As built in steps 4 and 5**: T1–T12 live in `src/solver/rules.ts`, every player-facing text in `src/solver/techniques.ts`, and the score weights and look-ahead length (2 steps) in `src/data/config.ts`. Every step ends in something the player can see (an X, a `?` or track), so the same steps work as hints. The generator can be told to make levels that need only techniques up to a tier (`npm run gen -- --tier 3`).

### 7.5 Tooling for level work

- `npm run gen -- --size 12x14 --tier 3 --count 200` produces candidates.
- `npm run pool` makes the candidate pool in `src/data/pool.json`: 30 levels for each of the 8 sizes and 4 tiers (960 in total), after the quality filter (§7.2 step 6). It takes about a minute. The pool is only for the Level lab, so the installed app doesn't keep it for offline use.
- `npm run levels` picks and orders the 100 levels of the Journey from the pool, and `npm run packs` makes the packs per size (§6.1).
- **Level lab page** (`/debug/lab`, in previews through Settings → Debug): view any level of the pool or a new one, step through the rule solver move by move, see the techniques used, and approve or reject with a note. Votes are kept on the phone; picks that were sent back are saved in `src/data/picks.json` and show up on every device; **Copy my picks** turns them into text to paste in a comment.
- **Automated tests** check every shipped level: unique, rule-solvable at its tier, clues match the solution, entrance and exit on the border.

### 7.6 Risks and mitigations

| Risk | Mitigation |
|---|---|
| Generated levels feel samey | Quality filter + tuning knobs (coverage, turn ratio, entrance/exit placement) + a curation pass in the Level lab |
| Rule solver misses a technique players use, so grades are off | Playtest; add techniques over time; difficulty is tunable data, not code |
| Hard levels need guessing | Rejected automatically in step 5 |
| Uniqueness check too slow on 12×16 | Solved: logic goes first (§7.3) |
| Big boards too fiddly on a phone | Width cap 12, taller boards, zoom, forgiving hit areas (§6.2); playtested in step 7 |

---

## 8. Screens and flow

```
Splash ─▶ Home ─▶ Game ─▶ Finish animation ─▶ Stats ─▶ Next level (Game)
            │        └─▶ Pause menu (resume · home · restart · dark mode · reduced motion)
            ├─▶ Levels (all packs) ─▶ Pack (4 pages × 25) ─▶ Game
            ├─▶ Endless: choose size and difficulty (§6.4) ─▶ Game
            ├─▶ Daily puzzle (§6.5): today ─▶ Game, or the calendar ─▶ Game
            ├─▶ Your stats
            └─▶ Settings
```

| Screen | Contents |
|---|---|
| **Splash** | Logo animates in (rails draw left → right, sleepers drop in) and fades into Home. Under 1.5 s. |
| **Home** | Bracks logo (animated rails underline), in a phone browser a tip to install the game first (until it is closed; one line that leads to Settings once the card is there), the card of the **daily puzzle** (§6.5), the button to the next or unfinished level with its size and difficulty (§6.3), **Levels**, **Endless** and **Your stats** buttons, ticket + star counters, settings cog. Clean and typographic, with no characters. |
| **Levels** | §6.3: a row per pack, in the groups Journey, Square and Tall, with a bar and how many levels are solved. |
| **Pack** | §6.3: 4 pages × 25 tiles (5 × 5), with stars and best time. |
| **Daily puzzle** | §6.5: the streak, and a calendar with every puzzle so far. |
| **Game** | Top bar: back · Level N with the board size below it · **timer** · pause. Second row: hearts · progress bar · score. Board with clues. Under the board: **Undo** and **Hint** with the number of tickets; Hint opens the choice between Smart Hint and Reveal (§5). |
| **Pause menu** | Opens with the pause button in a level; the clock stops. Resume, Home, Restart (right away, without asking; not during the tutorial), dark mode and reduced motion. In Endless also Change level. Nothing about the whole game, such as reset progress. |
| **Level stats** | §9.4: short stats card + **Next level**. |
| **Your stats** | Overall: levels solved, total stars, 3-star rate, total play time, hints used, best combo, track laid, and the average best time per board size. The daily puzzles (§6.5) and Endless (§6.4) have their own part. Opens from Home. |
| **Settings** | Dark mode (**auto** = follow system, default / light / dark), reduced motion, replay tutorial, backup (§11), reset progress (with confirm), the version. In a phone browser also how to install the game; in previews also Debug. Opens only from Home. |

Every screen fills the phone exactly. Only long lists scroll (Settings, Your stats, and Levels and the calendar on a small phone), and nothing bounces when you pull it.

---

## 9. Visual design and animation

### 9.1 Art direction

- **Original style**: soft, rounded, warm "toy railway". Clean board, chunky wooden sleepers, dark steel rails. A soft glow in the pack's colour behind the board.
- **No mascot, no characters, no trains as figures.** The track itself is the hero.
- **Palette**: light warm grey board, cream cells, wood brown `#C98A4B` sleepers, navy rails `#1F2A44`, success green `#3BB273`, mistake red `#E5484D`, accent signal yellow `#FFC531`. Each pack tints the backdrop and accents.
- **Typography**: rounded, friendly sans (*Baloo 2*), self-hosted. Tabular figures for clues, timer and score.
- **Style: Warm wood** (chosen in the step 9 playtest over a flat *Clean modern* one): rounded cream tiles on a wooden base, navy rails on wooden sleepers, font Baloo 2.
- **Pack colours**: 1 orange, 2 teal, 3 blue, 4 purple, each with a lighter version for dark mode. Used for the progress bar, the main button and a soft glow behind the board. Red and green are kept for mistakes and finished clues.
- **App icon**: one track in the shape of a capital B, on the dark blue of dark mode.
- **Landscape** (step 19 playtest): a quiet landscape in the free space above the board, in the pack's colour: *Meadow* (hills and trees), *Valley* (mountains and a railway bridge), *Harbour* (cranes, a sailing boat and a lighthouse) and *Night* (moon and stars). They belong to the parts of the Journey, and the packs per size use the same four for Easy to Expert. The sky needs some room, so on tall boards only the land shows, and without any room nothing. It stands still, fades out behind the numbers, and makes way for a Smart Hint and the stats card. Endless takes the landscape that goes with its colour.
- A test checks the contrast of all text and track colours, in light and dark.
- **Dark mode** (required): "night railway" palette (deep blue board, warm lamp glow on sleepers).
  - **Default = Auto**: the theme follows the phone/OS system setting (`prefers-color-scheme`). If the phone switches between light and dark (e.g. automatically at sunset), the app follows **live**, without a reload.
  - Settings can override this with **Light** or **Dark**; **Auto** is always the first and default option.
  - All colours are defined as theme tokens (CSS variables) from the first screen on, so every screen and the board work in both themes. No hard-coded colours in components.
  - The browser chrome follows too: `<meta name="color-scheme" content="light dark">` and a `theme-color` per scheme, so the status bar matches when installed on the home screen.
  - The theme is applied before the first paint (no white flash when opening the app in dark mode).
- All graphics are **SVG**, so they stay sharp at every size and are small to download.

### 9.2 Micro-animations (in game)

| Event | Animation | Duration |
|---|---|---|
| Lay track | Rails draw from where the slide started towards the finger; sleepers drop in one by one with a small spring. A quick swipe is drawn faster, 320 ms at most | 120 ms per cell |
| Piece completes (2 edges) | Gentle scale bounce 1.0 → 1.08 → 1.0 | 180 ms |
| Mark X | X strokes draw in quickly, one after the other | 110 ms |
| Clue satisfied | Number pops, turns green, a green ring fades out | 350 ms |
| Mistake | The wrong piece shakes in red and turns into an X, the board shakes, the heart swells, cracks and falls apart, red glow along the screen edges. Built in step 8 | 400 to 1100 ms |
| Score | One `+40` for the whole move floats up from the cell where it ended; the score counter rolls up | 800 ms |
| Combo | Combo word scales in with an overshoot above the board, colour and size go up with the tier | 450 ms |
| Progress | Bar fills smoothly; a soft light sweeps along it after every scoring move | 350 ms |
| Smart Hint | Board dims except the highlighted cells, which pulse; the card slides up from the bottom | 300 ms |

All times are in `MOTION` in `src/data/config.ts`. Undo, starting over and opening a level are not animated: the board just changes. With **Reduce Motion** on, everything stays in place and only fades (200 ms).

### 9.3 Finish animation (signature moment)

1. Last piece snaps → the timer freezes and briefly pulses; every clue flashes green (300 ms).
2. **Light runs along the route**: a warm glow travels from the entrance to the exit. Each sleeper lights up as it passes and then settles to a soft gold, and a small counter ticks up the number of pieces. Speed scales with route length (~2–3.5 s). **Tap to skip.**
3. While the light rides the last bit, the X cells fade, the board shrinks up and the stats card slides in from below (§9.4).

As built (step 11): the piece count stands above the board, where the combo word was. The light is a twinkle that rides the track with a short glowing trail and leaves small sparks behind; the gold is a warm amber, not yellow. It takes 45 ms per piece, 2.1 s at least and 3.5 s at most (40% longer since the step 13 playtest). The board shrinks and the stats card flies in from below at the same time, with the same curve (650 ms), starting while the twinkle rides its last 600 ms; there is no separate pause for the golden track any more. With Reduce Motion there is no light, only the golden track. The times are in `FINISH` in `src/data/config.ts`.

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
- As built (step 11): the level's name and size stay in the top bar, so they are not repeated on the card.
- **New best!** badge only appears when replaying and beating a previous time.
- Tickets earned (if any) stand behind the score, such as *+1 🎟*. The +3 for finishing 25 levels is part of that number.
- A daily puzzle (§6.5) also shows the streak, such as *5 days in a row*, and goes back to Home or the calendar instead of on to a next level.

### 9.5 Screen transitions

- **Home → Game**: the button you tap (Play, Continue or Next level) expands into the board (shared-element style). Cells cascade in diagonally, clues fade in afterwards.
- **Stats → Next level**: the stats card slides away left; the new board builds in from the right with the cell cascade.
- **Levels → Game**: the tapped tile zooms into the board.
- Sheets slide up from the bottom. Questions (Out of hearts, reset progress) spring up in the middle of the screen, which gets a bit darker behind them.
- As built (step 12): the zoom from button or tile to board and the fades between screens use the browser's view transitions (iOS 18 and later); older phones switch without them.
- **Reduced motion** (the **Reduced motion** switch in the settings: it starts out as the phone has it, and once used it counts for Bracks alone, also when the phone asks for less): replace movement with short fades and skip the light run (show the final state).

### 9.6 Sound and haptics

- **No sound or music in v1.**
- No haptics: iOS Safari doesn't support them for web apps.

---

## 10. Technical design

| Area | Choice | Why |
|---|---|---|
| Language | **TypeScript** | One language for game, generator and tests |
| Build | **Vite** | Fast dev server, simple static build |
| UI | **React**, with animations in plain **CSS** and the browser's view transitions | Small download, smooth on a phone |
| Board | **SVG** rendered by React, with a zoom/pan wrapper | Crisp, easy to animate rails (stroke-dash) and the light run |
| State | Small stores of our own, without a library: one per game, one for the save | Undo = history of boards |
| Storage | `localStorage` (versioned JSON) | Progress, stars, times, tickets, settings, in-progress board |
| PWA | `vite-plugin-pwa` (manifest + service worker) | Install to home screen, offline play |
| Tests | **Vitest** (with jsdom for the screens) | Engine, solvers, every shipped level, main flows. Looks and animations are checked by hand in a browser |
| Hosting | **Netlify** (free plan), connected to the GitHub repo | Works with a private repo (GitHub Pages needs a paid GitHub plan for that); a free **preview link for every pull request**, so each step can be tested on the phone before merging. Updating the main address costs credits, so that only happens for merges with `[release]` in the pull request title |
| CI | GitHub Actions | Type check, tests and build on every pull request |

**Installed app** (step 15)
- The service worker stores all files on the phone after the first visit, so everything works without internet. The launch pictures are left out: the iPhone gets those when the app is installed.
- A new version is downloaded quietly and waits. Home and Settings then show "There is a new version · Update"; never during a level. Without a tap it starts by itself once the app was fully closed.
- The game looks for a new version when it opens, and when the player comes back after half an hour or more.
- On the home screen everything starts 32 px lower than in Safari: iOS blurs a strip below its status bar there.
- The iPhone fetches the icon without being logged in. Previews are behind a Netlify login, so an app installed from a preview gets a letter as its icon.
- Icon and launch screens are drawn by `tools/icons.cjs`; a new iPhone screen size goes in `tools/launch.json`.
- On an iPhone the installed app has its own storage: progress made in Safari only moves along with a backup code (§11). A tip on Home says to install first (step 18).

**The main site** (version 1.0)
- Only a merge with `[release]` in the pull request title updates it, for 15 Netlify credits; the free plan has 300 a month. Playing costs almost nothing: about 0.3 MB on the first visit and with every new version, and hardly anything after that. When the credits run out, Netlify takes the site offline until the next billing period. Installed games keep working then, because they don't need internet.
- On its free plan, Netlify adds a small *Powered by Netlify* badge in the bottom right corner of the main site. It would cover the Hint button, so every screen leaves that strip free while the badge is there (`--bottom` in `app.css`).
- A message with the address shows the name, a short line and the icon (`index.html`).

**Code layout**

```
/src
  /engine      board model, rules, checking, score, clock (no UI)
  /solver      exact solver + rule solver (used by hints AND the generator; no UI)
  /generator   makes levels, for the pool and for Endless (no UI)
  /board       SVG board, pieces, gestures, zoom, light run
  /ui          screens, save, theme (theme.css, app.css)
  /ui/saves    a save of every released version, for the tests
  /data        levels.json (Journey), packs.json, daily.json, dailyKinds.ts (recipes), pool.json, picks.json, tutorial,
               config.ts (tunable numbers)
/tools
  generate.ts  makes levels on the command line (npm run gen)
  pool.ts      makes the candidate pool (npm run pool)
  levels.ts    picks and orders the Journey (npm run levels)
  packs.ts     makes the packs per size (npm run packs)
  daily.ts     makes the daily puzzles (npm run daily)
  icons.cjs    draws the app icon and launch screens
```

Tests stand next to the code they test (`*.test.ts`).

The **engine, solver and generator have no UI dependencies**, so the game, the generator and the tests share the same rules.

**Performance targets**: 60 fps during drag and animations on an iPhone 12 or newer, also on 12×16 boards · first load under 2 s on 4G · app download under 1.5 MB.

**Accessibility**: colour is never the only signal (mistakes also shake; the exception is a finished clue, which only turns green, at the player's request), forgiving hit areas, reduced motion support, sufficient contrast in both themes.

---

## 11. Saved data

```ts
{
  version: 1,
  levels: { [id]: { stars: 1-3, bestTimeMs: number, bestScore: number } },  // solved levels only
  games: { [id]: { board, past /* for undo */, hearts, mistakes, hints, keptGoing, points, bestCombo, scored, elapsed } },  // unfinished levels
  last: levelId | null,   // opened last
  taught: levelId[],      // tutorial done or skipped (step 14)
  skipped: boolean,       // chose "Skip tutorial": no help by itself either (step 19)
  spent: number,          // tickets spent on hints and new hearts; what was earned follows from `levels` (step 13)
  settings: { theme: 'auto' | 'light' | 'dark', motion: 'auto' | 'full' | 'less',  // both 'auto' at first
              generator: { w, h, difficulty, coverage, straightness, maxStraight, extraGivens },   // the choice for Endless (step 20)
              tipClosed: boolean },   // the tip to install the game (step 18)
  stats: { totalTimeMs, hintsUsed, trackLaid, bestCombo },   // added up over all games, also unfinished ones and replays (step 15)
  endless: { played: number, stars: number, bestTimeMs: { "10×12 3": number },   // by size and difficulty 1 to 4 (step 20)
             now: { level, key, game, stars } | null, next: { level, key } | null },   // the level itself is saved too; `key` = its settings
  daily: { solved: { "2026-12-25": { stars, bestTimeMs, bestScore, onDay: boolean } },   // by date; `onDay` = counts for the streak (step 21)
           games: { [id]: ... } },   // unfinished ones, by level id
}
```

As built (step 12): one entry `bracks` in `localStorage`, written after every move and when the app goes to the background. Damaged parts are left out, the rest stays. Results belong to the level itself, not to its number. Every web address has its own storage: progress in a preview does not move to the main site.

**Updates never cost progress** (step 18). The rules for every version after 1.0:
- Released levels never change or move; new levels come after them in their pack, or in a new pack. `npm run levels -- --lock` puts a mark of each one, in every pack, in `src/data/released.json`, just before a release. From then on a test compares them, and `npm run levels` and `npm run packs` refuse to change them. The daily puzzles are locked by date, 90 days ahead (`DAILY` in `src/data/config.ts`); later ones can still change in a next version. Locked since version 1.0; run it again before every release, for new levels and the next daily puzzles.
- `src/ui/saves/` has a save as every released version wrote it, and a test reads them all. When the saved data changes: add a file, never edit one.
- Before a new version touches the save, it keeps a copy (`bracks-before`) of how the last version left it. The copy is used when the save can't be read.
- The address of the game must stay the same: another address starts with an empty storage.

**Backup code** (step 18): Settings → Backup shows everything above as one line of text, `BRACKS1.….`, to copy or share. Pasting it on another phone, or at another address, first shows what is in it and what it replaces. A code that is damaged, cut off or from a newer version changes nothing. With all 1,100 levels solved it is about 16,000 characters.

---

## 12. Milestones

The detailed step-by-step build plan, with a test checkpoint after every step, is in **[PLAN.md](PLAN.md)**. In short:

| Phase | What | Steps in PLAN.md |
|---|---|---|
| 0 | Setup: repo, deploy, cloud workflow | 1 |
| 1 | **Engine, solvers and generator** (riskiest, so first) | 2–5 |
| 2 | Playable board with the agreed controls | 6–8 |
| 3 | Look and feel, finish animation, stats page | 9–11 |
| 4 | Game loop: home, level grid, saving, hints, tutorial, PWA, endless mode | 12–16 |
| 5 | 100 levels, polish | 17–18 |
| 6 | Level menu and 1,000 more levels, better Endless, daily puzzle, go-live | 19–21 |

---

## 13. Future ideas (not in v1)

- **Sound**: soft SFX (track click, clue chime) as an option.
- Wider zoom-first boards (14×14, 15×15).
- **New mechanics** for later packs (each needs solver support):
  - *Stations*: cells the route must pass through.
  - *Bridges* (planned, PLAN step 23): a + piece where the route crosses itself.
  - *Portals* (planned, PLAN step 24): the route goes in at one cell and comes out at another.
  - *Rocks*: blocked cells.
  - *Two routes*: two separate railways with their own entrances.
- Purist mode (no instant checking).
- Tickets for a streak, such as 3 for every 7 days in a row.
- Track style themes unlocked with stars.
- Native iOS port, if wanted.

---

## 14. Decisions log

| Date | Decision |
|---|---|
| 2026-12-21 | Web app / PWA · hearts with instant checking · hints cost tickets earned with stars · spec as SPEC.md in the repo |
| 2026-12-21 | No mascot or characters · finish = light runs along the track → stats page (time) → Next level · English only · 100 levels, 8×8 minimum · no audio in v1 · cloud-first workflow |
| 2026-12-21 | Level grid with 4 pages × 25 · timer always visible at the top · 12×16 max · no auto-X · controls per §4.2 |
| 2026-12-21 | Hosting on Netlify instead of GitHub Pages (private repo, preview link per pull request) · build follows PLAN.md with a test checkpoint after each step |
| 2026-12-21 | Generator accepts only levels that logic alone solves without guessing (§7.2 steps 3–4, §7.3); this proves uniqueness and is ~20× faster than the plain search |
| 2026-12-21 | **Dark mode required**, default **Auto** = follows the phone's system setting live; manual Light/Dark override in settings (§9.1) |
| 2026-12-21 | At most 2 rows and columns together may be empty (clue 0) in a generated level (§7.2 step 6) |
| 2026-12-21 | Longest straight run default 7 cells · **Endless mode moves into v1**: the generator settings live in the game's Settings, and the game can make new levels on the phone (§6.4, PLAN step 16) |
| 2026-12-22 | Double tap is only for `?`; zooming back out goes with a pinch or the **Fit** button (§6.2) |
| 2026-12-22 | The player must lay track in at least 34 % of a level's cells: with fewer, most of the work is given away (example: 12×14 seed 10019) |
| 2026-12-22 | At most 1 empty row or column per level (was 2): most rejected levels had 2. Approved levels stay in the pool as they are, rejected ones are left out |
| 2026-12-22 | At most 11 % of a level's cells may be given, after the first round of picks in the Level lab (§7.2 step 6) |
| 2026-12-23 | Normal merges no longer update the main Netlify address, to save credits (15 each); only pull requests with `[release]` in the title do |
| 2026-12-23 | A track slide stops in front of an X instead of replacing it (§4.2) |
| 2026-12-23 | **Step 8 rules**: only track in a cell without track costs a heart, and that cell becomes an X; connections are never checked and can be changed by sliding again; X marks are never checked and give no points. One slide can fill a whole row or column. No small `?` next to loose ends. Undo gives no hearts or points back. A level is solved when the whole route is laid, without needing the X marks |
| 2026-12-23 | Sliding from an empty cell onto an X clears X; slide back stays (removed again on 2026-12-23, step 8); the board size is shown under the level number (step 7 playtest) |
| 2026-12-23 | **Style**: Warm wood; Clean modern and the style switch are removed. A text tells the player when only the connections are left (step 9 playtest) |
| 2026-12-23 | A finished clue only turns green, without a ✓. Animation times approved (step 10 playtest) |
| 2026-12-23 | The light at the end is a twinkle that rides the track, gold is a warm amber, and the stats card flies in while the board shrinks (step 11 playtest) |
| 2026-12-23 | The game has its own Reduced motion switch, so the phone can keep Reduce Motion on while Bracks shows every animation. Every unfinished level is kept, not only one (step 12) |
| 2026-12-23 | No light along a full row or column any more. Questions such as Out of hearts are in the middle of a darker screen (step 12 playtest) |
| 2026-12-24 | A hint never says only that a row or column is full, because the green number shows that. Small steps of the same kind are one hint. Tickets follow from the stars, so changing the numbers also works for levels that are solved already (step 13) |
| 2026-12-24 | A slide that starts on an X clears X marks. The twinkle takes 40% longer, and the stats card starts coming up before it is done (step 13 playtest) |
| 2026-12-24 | The tutorial guides the first moves of levels 1 to 3 on the board itself, instead of extra given pieces (step 14) |
| 2026-12-24 | Hints are free in levels 1 to 3, so nobody starts level 4 with fewer than 5 tickets (step 14 playtest) |
| 2026-12-24 | New versions wait for a tap on Update, or for the next fresh start, so a game is never interrupted (step 15) |
| 2026-12-24 | In levels 1 to 3 mistakes do cost hearts, and three new ones come when they are gone, so the hearts match the stars. An X placed again where a mistake was made is no longer red (step 15 playtest) |
| 2026-12-24 | Endless levels only need steps that Smart Hints can explain, and the next one is made while you play (step 16) |
| 2026-12-24 | A level has its own short pause menu instead of the full settings, which now open only from Home (step 16 playtest) |
| 2026-12-24 | The 100 levels: a steady climb in every pack with a breather every fifth level, approved levels first, few and spread out given pieces (step 17) |
| 2026-12-24 | Released levels never change or move, so updates never cost progress (§11). Restart no longer asks. The released game has no Debug link, because those pages can wipe progress (step 18) |
| 2026-12-24 | The go-live for family moves to step 21, after the level menu, better Endless and the daily puzzle. The address becomes brackss.netlify.app. New B logo, backup code, install tip and portrait only (step 18) |
| 2026-12-24 | The size packs come in two rows, Square and Tall. 11×11 leaves the 100 levels, where it sat oddly between 10×12 and 12×12, and gets its own pack (PLAN step 19) |
| 2026-12-24 | Keep going without hearts costs 10 tickets. Screens no longer bounce when you pull them (step 18 playtest) |
| 2026-12-25 | 1,000 more levels in packs per size. Every page of 25 is open from the start, also in the Journey, and the levels on it open one by one. After a finished page, Continue goes to the next page, and then to the next pack (step 19) |
| 2026-12-25 | Bigger *All track cells found!* prompt, in the free space above the board. Out of hearts has only its two buttons. The clock also stands still while a hint is open. On the home screen the top bar moves down another 12 px, because its title was still a bit blurred (step 19 playtest) |
| 2026-12-25 | A landscape above the board, one for each difficulty, to fill the free space on square boards. Levels 1 to 3 help a player who makes no move for a while, for free (step 19 playtest) |
| 2026-12-25 | Tablets and computers: the bars, the cards and the landscape no longer stretch over the whole screen, and small boards get bigger. The help for a stuck player comes after 15 and 30 seconds, was 20 and 40 (step 19 playtest) |
| 2026-12-25 | Better Endless: you choose a size and a difficulty in Endless itself, and it is remembered. The sliders move from Settings to Advanced there; look-ahead is now simply Expert. Best times are kept per size and difficulty. Its stars earn tickets by the same rule as other levels: 3 stars is 1 ticket (step 20) |
| 2026-12-25 | One swipe can change several complete pieces: a finger that goes on from a complete piece into another cell with track did mean it, so that piece changes too. Stopping or going back there still changes nothing (step 20 playtest) |
| 2026-12-25 | Daily puzzle: made in advance instead of on the phone, so every one is checked against all other levels. Every day of the week has its own kind, from small and easy to hard, at most 10×12. From 1 December 2026; older ones stay open, but only a puzzle solved on its own date counts for the streak (step 21) |
| 2026-12-25 | The daily puzzle comes first on Home, in a compact card without a picture of the board. The button to the levels says Continue or Next level, so there is never more than one Play (step 21) |
| 2026-12-25 | Version 1.0, for family. All levels are locked, and the daily puzzles up to 25 March 2027. A link to the game shows its name and icon in a message, and nothing ends up under the badge that Netlify puts on free sites. A streak earns no tickets for now (step 21) |
| 2026-12-27 | Planned, not built yet: version 1.1 with the notes from the first days (PLAN step 22), then levels with bridges and levels with portals (PLAN steps 23 and 24). This document changes when they are built |
| 2026-12-28 | Planned for version 1.1: a page with the licences of the font and the code Bracks uses, with a line about the origin of the puzzle, and other names for two hints (*Next step* and *Dead end*). The track keeps its look, and a hint keeps costing a star |

**Confirmed in playtest** (PLAN.md step 7): the double-tap timing (~250 ms).

---

## 15. Workflow (cloud-first)

- All work happens in **Claude Code on the web** (cloud sessions on the GitHub repo); nothing needs to run on a computer at home.
- Each step of [PLAN.md](PLAN.md) runs in its own session on its own branch and is delivered as a **pull request**. You review on GitHub (also works on your phone) and merge.
- Every pull request gets a **Netlify preview link** to test on the iPhone before merging; a merge to `main` updates the main Netlify address only if the pull request title has `[release]` (last: version 1.0).
- The two reference videos stay local and out of the repo; this spec contains everything needed from them.
