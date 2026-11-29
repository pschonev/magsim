# Frontend improvements

Status: items marked **done** are implemented and checked in headless Chrome (`/tmp` scripts, not in the repo).

Collected from review of the React app (post-M6). Earlier observations live in the "Observations from the React refactor" section of `analysis_ideas.md`.

## Analysis: heatmaps

- **done** Matchup heatmap: highlight the hovered row and column (outline only) to make it easy to follow one racer.
- **done** Environment heatmap: same hover highlight.
- **done** Environment heatmap layout:
  - Group columns by board, separated by vertical lines or gaps.
  - X-axis labels horizontal. Player count on the first row; board name below it, larger, spanning all player counts of that board (not repeated per column).
  - Twisty Twirl last, split into one group per Twist card, each by player count. Fans Demand Chaos (draws two more cards) gets its own groups too. Twisty races without a card are dropped.

## Analysis: charts

- Ability Speed:
  - **done** offset bug (the two stacks used separate stack ids). re-roll accounting (new batch, 500/500 replay match on movement columns).
  - Offset bug: the left side starts on a half bar at the top; the right side sits almost a full bar lower than the left.
  - Account for effects that cost another racer movement indirectly, e.g. forced re-rolls (Critic, Party Pooper) count as negative movement for the affected racer. Value: actual roll difference (old roll minus new roll). Needs new telemetry and a batch rerun.
- **done** Momentum and Engine multiple axes (axis lines sat at zero; now on the plot edge).
- **done** Global charts: connected cards, all four boards labelled, ordered Standard, Wild, Whirly, Twisty.
- **done** New: game-length measures (Game Length scatter, Triggers heatmap; the heatmap colour range is clamped to the 97th percentile of |shift|).
  - 2D scatter, one point per racer. X: how much other racers' abilities trigger in this racer's races, relative to their normal rate (so trigger-happy and trigger-shy racers are comparable). Y: average `total_turns` of the racer's races.
  - New heatmap: cell (A, B) = racer B's triggers per race when A is in the race divided by B's overall average. Estimate, not a direct measure.

## Tables

- **done** Summary tables show all racers on one page with sticky headers. Raw Races/Racer Results tables stay server-paginated.
- **done** Tables and charts share one tab bar; one view at a time, full width.

## Simulator tab

- **done** Remove the second "debug logging" toggle near the log viewer (does nothing).
- **done** Layout so the log and the board fit on one screen:
  - Turn controls below the settings.
  - Racer turn indicator below the turn controls.
- **done** Whirly World warps get different colours.
- **done** (untested with a Hotel lineup) Show starting VP as "+N start" next to a racer's VP, so it matches the dataset's `final_vp`.

## General

- **done** Remove Python/Polars version and boot time from the deployed build (local debugging only).
- **done** Top-left title: `magsim`, not "Magical Athlete".
- **done** Themes: one dark, one light. Header toggle, default to system, choice saved in the browser. Dark uses the chart background colour, not blue.
- **done** Run Analysis button: far too green; tone down.
- **done (first pass)** Use bright saturated accents (red, yellow, green, purple, from the racer colours file) on borders and buttons: 70s, goofy, colourful.
- **done** Symbols (icons) instead of emojis in tab names.
- **done** Remove the chart height pixel control.
- **done** Charts use the full width.
- **done** Charts react to viewport size and never grow much beyond it.
- **done** Default-styled white controls (e.g. start position +/−) need theming.

## Carried over (not yet done)

- Favicon and web manifest for the new app.
- Error boundary so a crash shows a message instead of a blank page.
- Keep the browser E2E scripts as `web/e2e/` with an npm script.
- Verify visually against the notebook: heatmap colour scale, Momentum and Engine charts, wheel zoom, tooltips.

## Data / batch simulation

- Oversample Twisty Twirl in future batches. The per-card, per-player-count heatmap columns have only about 750 races each, while the Standard board has far more races than it needs.
- Re-roll movement (Critic, Dicemonger, Magician rerolls; Party Pooper rejected sixes) is now recorded in the existing `pos/neg_self/other_ability_movement` columns (new minus old roll). Done in `simulation/telemetry.py`; takes effect after the next batch run. No schema change.
- Oversample via the config: repeat `TwistyTwirl` in `boards` (e.g. 4x gives ~57 % of races, ~1,700 per card and player count at 100k runs). The generator splits the budget evenly per listed board entry; hashes stay unique.

## Notes from the UI pass

- The simulator sidebar (settings, controls, racer cards) scrolls on its own; the controls are partly below the fold on a 900 px screen. Collapsing Share/Copy/Paste into a menu would help.
- The Twisty Twirl per-card columns come from the `twists` column; the committed `docs/results/` snapshot lacks it, so those columns appear only with newer data.
- Quadrant charts get crowded with 71 racers (labels overlap); consider label collision hiding or zoom.

# Round 2

Design palette from the magsim GitHub button: blue `#6ca1d8`, pink `#ee83b3`, yellow `#f6ae00`, green `#539912`, orange `#fd5a10`, on black/white. Header stripe: drop the 4 colors; keep everything purple, or use these colors sparingly.

## Charts

- Ability Speed:
  - Racer names must stick to the left end of their bar again (now fixed in a far-left column, too far from the bars).
  - Every racer shows a minimum +0.01 self speed, even racers without self movement (Re-Runner, Lovable Loser). Find out why.
- Interactions heatmap:
  - Row/column highlight lines are far off the real rows/columns (at least 50 % wrong).
  - Yellow highlight clashes with the heatmap colours.
  - Hover flickers (whole chart redraws on mouse move).
  - Needs a non-linear colour scale: Icarus (eliminated by a six) and Party Pooper (prevents sixes) reach +150 %, other strong/weak matchups are about ±50 %.
- Triggers heatmap: option to reverse the axes.
- All heatmaps: also write the axis labels on top and on the right.
- Environment heatmap:
  - Make it clearer what is a board and what is a Twist card.
  - Too much grey: outliers hide interesting values. Use middle grey plus two colours per side, so good/bad environments are distinguishable from insane outliers.
- Game Length scatter: x label is confusing. It means "how much more this racer makes others trigger their own abilities compared to their average". Rename.

## Tables

- Every column gets a short, human-readable explanation on hover over the column name. Add a formula only if it is short; skip complicated ones.
- The game-length / trigger-pull statistic is missing from the tables.

## Simulator layout

- No scroll bars for subsections of the dashboard. The sidebar (config, controls, racer cards) must not scroll on its own.
- Put these under an "Advanced" collapsible: scripted dice, debug logging, copy config, paste config.
- Move `Reset` next to the Advanced toggle; remove the "Updates automatically" text.

## General

- Header: stop using 4 colours; all purple.

## Data: simulation, tracing or calculation (to verify)

- Nemesis looks too fast: ability speed 4.34 in the data. Expected roughly 4 * 3.5 * 1/6 = 2.33 if she rolls whenever someone else rolls and moves only on a matching roll. Check the implementation and the tracing.
- Not accounted for in ability movement yet:
  - Hog Knight giving +speed to others.
  - Nepo Baby starting on tile 12 (+12).
  - Show-Off rolling more than one die (every die after the first; and busts that skip his move).
  - Stunner turning every roll of runners around her into a 1.
  - Mr Dice Guy choosing among several dice (expected roll above 3.5).
- Maybe out of scope: track how a dice roll triggers other racers' abilities and moves them forwards/backwards, to show how Mr Dice Guy helps Inchworm, Party Pooper, Lackey, Nemesis (and copies of them).
- Trigger counts look low: Gunk has 10.1 triggers per race in Dynamics, but he should trigger on every other racer's main move (20+ expected).
- Trigger pull: Hog Knight is a massive outlier; unexpected, since he should not make others trigger their own abilities that much more.

## Round 2: findings on the data items

- Nemesis (verified): her movement is counted twice. The ability pushes a real move and also reports `movement_distance`; telemetry records both. A scripted match of 3 gave `pos_self` 6.0. Fix in telemetry (racers stay untouched).
- Minimum +0.01 self speed (cause found): the Hog Knight hog's +2 and its trigger are credited to whoever rides the hog. Every racer that ever takes the hog gets a little self speed and a trigger. The same cause makes Hog Knight the trigger-pull outlier: passive racers (Show-Off, Re-Runner, Nepo Baby, Mr Dice Guy, Spoilsport, Stunner) jump from about 0.05 to about 1 trigger per race when he is in the game. Fix: credit the hog to Hog Knight.
- Gunk's triggers are correct (27.9 per race in the data, about one per other racer's turn). The 10.1 in Dynamics is "Race Trigs", the average triggers per racer over all racers in the race. Needs a clearer column name and an explanation.
- Not tracked yet (needs telemetry): Nepo Baby +12 start, Show-Off extra dice, Stunner forced 1s, Mr Dice Guy's chosen die. Hog Knight's +2 to riders is covered by the fix above.
- Every telemetry fix changes the movement columns, so it takes effect only after another batch run. Roll-triggered ability chains (Mr Dice Guy helping Inchworm and others) stay out of scope.

## Round 2: telemetry fixes done (take effect after the next batch run)

- Nemesis counted once (700-race replay: 3.90 to 1.90 self movement per turn).
- Hog Knight: the hog's +2 and its triggers credited to Hog Knight (riders no longer get self speed or triggers; Hog Knight gains 0.66 other movement per turn).
- Nepo Baby +first corner (12) at the start, Show-Off extra dice, Mr Dice Guy's chosen die (versus an average d6), Stunner's forced 1s (versus an average d6).
- Tests: tests/test_movement_attribution.py (8). A 700-race replay keeps all final VP identical.
- Show-Off busts and Mr Dice Guy without duplicates already count as a skipped main move at the average roll.

## Round 2: status

**Done** (checked in headless Chrome, 44 checks): Ability Speed names at the bar ends; Interactions hover lines aligned and flicker-free (drawn outside the chart, no redraw), neutral line colour, square-root colour scale; Triggers axis swap; axis labels on all four sides; Environments with Boards vs twist-card sections, double gap and the same scale (far less grey); Game Length axis rename; column explanations on all tables (hover); new Trigger Pull table; Simulator sidebar without scroll bars, Advanced section (dice, debug, copy, paste), Reset beside it, no "Updates automatically"; purple header.

**Waiting for the new batch:** the +0.01 minimum self speed, the Hog Knight trigger outlier, Nemesis speed and the newly tracked dice abilities all come from the telemetry fixes and only show up once the batch has been rerun and the web assets refreshed.

**Not done:** roll-triggered ability chains (Mr Dice Guy helping Inchworm and others).

# Round 3

## Tables and navigation

- No `Trigger Pull` tab. `# Races` already lives in Overview, `Avg Game Len` in Dynamics; `Triggers Caused` goes into the Abilities table.
- Remove the `Game Length` scatter. It shows the same thing as `Excitement` (tightness correlates with ability triggers, game length with volatility). Keep only `Excitement`.
- Top navigation gets two splits: 2D scatterplots | heatmaps and global charts | tables.
- Filters behind a collapsible, collapsed by default, so the first view shows the full chart without scrolling.

## Heatmaps

- Triggers: swap the initial axes. The toggle must look like a toggle, not a checkbox (applies to all switches).
- Interactions: still hard to tell good from bad matchups.
  - Grey zone up to about ±10 %.
  - The colour scale reaches its ends at about ±35 %, so strong matchups become bright blue / bright pink / red. Outliers (190 %) are clamped instead of stretching the scale.
- Environments needs more grey as well; Triggers a little more (currently the most sensible).
- X-axis labels: the top ones run in the opposite direction of the bottom ones. Wish: all labels horizontal, alternating between top and bottom (and rows) so they fit next to each other and stay readable.
- Scatterplot explanations: on top, shown on hover over an info icon (instead of below the chart).

## Simulator

- Playback bar: `Speed` label sits next to the speed selector; the Reset button takes the left side of that row.
- Share button moves next to `Advanced`.
- The saved row should keep everything on one screen, even with 6 racers.

## Round 3: status

**Done** (headless Chrome, regression script passes): Trigger Pull tab removed and `Triggers Caused` added to Abilities; Game Length scatter removed; navigation split in three groups on one row; filters collapsed by default with a summary and the Run button in the bar; real toggles for all switches; Triggers heatmap starts swapped; colour scale with a grey zone to ±10 % and full colours from ±35 % (Triggers ±15 % / ±60 %, VP mode ±0.15 / ±0.5 VP); horizontal axis labels staggered over six slots (top and bottom); info icon above every chart; Reset next to Speed, Share next to Advanced, 6 racers fit on one screen.

**Checked on the new data (249,067 races):** grey/mid/saturated shares per heatmap, twist-card columns, and Triggers (racers whose ability almost never triggers are no longer measured; the 6 passive racers made whole columns noise).

# Round 4

## Data oddities

- Racers that trigger far more when Null is in the game (Mr Dice Guy, Nepo Baby, Re-Runner, Show-Off, Spoilsport, Stunner, shifts of +900 %).
  - Finding: Null is correct. Null strips Hog Knight's ability while he is behind it; the hog fix looked the owner up by "who holds the hog ability", found nobody and fell back to the rider. These passive racers (about 0.002 triggers per race) then got the hog's triggers. Fix: find Hog Knight by racer, not by ability. Needs a batch rerun.
  - The percent shift is scale-free per racer (each racer is compared to itself), so mixing 1 and 40 triggers per race is fine; the 900 % came from baselines near 0. The six passive racers are already left out as the triggering racer.
- Show-Off AI (maths, exact): from the first die on, continue if the next die is higher, bust (no move) if equal or lower.
  - Expected movement: optimal rule 4.653, current rule "continue while last die <= 3" 4.650, "<= 2" 4.472, "<= 1" 4.028, plain die 3.5. Bust chance: <=1 2.8 %, <=2 9.3 %, <=3 20.6 %, <=4 38.2 %.
  - So the AI is not bad; "only on a 1 or 2" is safer but lower. The measured bust rate is 25.6 % (hazard overrides push it above 20.6 %).
  - The chart shows only about +0.3 per turn because a bust is charged as an average roll (3.5) although the forfeited die is about 2 (he only continues on low dice). The true gain is about +0.7. Fix in telemetry: charge the first die. Needs the same batch rerun.

## Requests

- Twist card hover: show what the card does when hovering a card label in the Environments heatmap (static table of card texts keyed by name; unknown names get no tooltip).
- Environments: toggle to group by player count first, then by board / twist card.
- Dynamics: new stat for each racer, correlation between player count and VP shift (positive: likes more players); same for game length and VP.
- Move `Avg Game Len` from Dynamics to Overview, second to last.
- Movement: add the share of games the racer was eliminated in.

## Round 4: status

**Done:** card descriptions on hover over a twist card label in Environments; Environments toggle "Group by player count first"; Player Count Pref and Game Length Pref in Dynamics (correlations of the racer's VP and the game length against its board/player-count average); Avg Game Len moved to Overview (second to last); Eliminated % in Movement. Telemetry fixes for the next batch: Hog Knight is found by racer instead of by ability (Null strips the ability), and a Show-Off bust costs the forfeited first die instead of an average roll (net gain about +0.67 per turn instead of +0.3).

**Needs a batch rerun:** the two telemetry fixes above (the third batch).

**Found, not fixed (engine, off-limits):** a race can end differently depending on which races ran before it in the same process. 3 of 4,000 sampled races (0.07 %) differ between two run orders, all on Twisty Twirl, all with Mush. The same config replays identically in a fresh process, so the stored result and the Simulator can disagree for those races.

# Data audit (2026-11-24)

Method: replayed 5,000 + 4,000 real races with the batch telemetry and attributed every stat change (triggers, the four movement buckets, skips) to the event, the ability and the credited racer; checked movement per trigger against card values; invariant checks over all 249,067 races.

## Fixed in telemetry (needs the next batch)

- Hogs now belong to whoever started on that hog (Hog Knight or a copy of him); a copied hog was credited to its rider (e.g. Mole).
- Powers the engine applies without an AbilityTriggeredEvent now count as triggers: Mr Dice Guy (each main roll, about 6 per race), Show-Off (each time he rolls extra dice, about 3), Stunner (each forced 1, about 8). They were the "near-silent" racers left out of the Triggers heatmap.
- Earlier today: Hog Knight found by racer when Null strips him; Show-Off busts charge the lost first die.

## Verified as correct

- No ability credit goes to a racer who does not own the source (0 after the fixes).
- Movement per trigger matches the cards (Lackey, Romantic, Heckler, Duelist 2; Centaur -2; Inchworm, Leaptoad, Scoocher, Party Pooper, Huge Baby blocker 1; Legs 1.5; Mole 2.5; Alchemist 2.55; Gunk/Null -1; Coach +1; Hare +2; Icarus +3; Stepdad +2).
- Results per race = racer count; sum of turns = total turns; nobody is both eliminated and finished; dice averages only deviate for racers that change dice (Party Pooper 2.95, Mr Dice Guy 3.95, Dicemonger 4.09, Magician 4.28).
- VP: on Standard without VP-changing racers only 0/2/4 occur; every negative VP comes from Hotel or a copy of Hotel; Season Finale winners get 6.

## Engine / racer bugs (fixed 2026-11-24, with permission)

- Heckler: turn-start position now lives on the game state (`GameState.turn_start_position`, set in `run_turn`) instead of a class-level dict shared across races. Removes the order dependence (Mush, Copycat, Null) and the stored-vs-Simulator mismatch.
- Cheerleader / simultaneous moves: racers crossing the line after the race has ended get no rank (`check_finish`).
- Spoilsport: the trigger is queued before the race ends, so telemetry records it.
- Copycat: switching who it copies is no longer a trigger (no Scoocher scooch, no trigger count). Changed the expected value in the existing test `tests/racers/test_copycat.py::test_copycat_basic_ability_gain` from 7 to 6 (it pinned the old scooch).

## Open questions added

- Show-Off and Scoocher (is every extra die a power use?); Mr. Dice Guy and Stunner have the same gap.
- Understudy copying Mastermind, both predicting the winner: two 2nd places.

## Modelling choices to be aware of

- An extra turn (Hopfrog, Genius, Magical Athlete 4) is recorded as every other racer losing a turn, so it shows under "-Others" instead of "+Self". Per-turn normalisation makes the size equal; only the bar differs.
- Eliminations are deliberately not part of Ability Speed (elimination is not speed).
- Hog takeovers count as a Hog Knight trigger (about 2.9 of his 7.8 per race).

## Data audit, round 2 (2026-11-24, after the fixes)

Fresh simulations with the fixed engine (8,000 + 6,000 races): 0 foreign ability credits; no finish position above 2; double 2nd place only with Mastermind plus a copy (open question); sum of turns = total turns; run order no longer changes any result (0 of 4,000).

Fixed in this round:
- Telemetry: a hog's bonus under Le Saboteur's reversal (-2) was charged to the rider; now matched by size, not sign.
- Suckerfish: its "land on the target tile" override applied to whatever move came first (a Centaur trample carried it forward 8). Now only the ride uses it.
- Environment heatmap: Σ total column per board / twist card and an "All" group (per player count and grand total); the same in the player-count-first grouping. The grand total is always 0 (shifts are relative to the racer's own average).

Found, not fixed:
- Flip Flop / Diva swapping with Huge Baby: Huge Baby's blocker treats the simultaneous swap as landing on its space, redirects the swapper and pushes it away, so the swap breaks. The card says a swap is simultaneous and never shares a space. Engine change (simultaneous warp vs Huge Baby), not done yet.
- Deadlocks: 0.35 % of races hit the 300-turn limit (e.g. Stunner + Gunk + Skipper on the Start: every forced 1 moves 0 and gives Skipper the turn again; Randomness Ceased + Curse Wands). `batch.py` drops these races entirely (loop errors are stored with an error code), so they never appear in the data.
- Test flakiness: the `scenario` fixture uses an unseeded `random.Random()` for everything except the scripted dice (twist draws, Egg's draw). The "known flaky" tests (Scrying Pool, Soulmate, unforced twist draw) fail at random, not because of engine state. Fix: a default seed in `tests/conftest.py`.

# Round 5: UX review (agent, from 19 screenshots; not yet acted on)

Top issues:
1. Track text upside down on the bottom straight and left curve (tile numbers and warp labels inherit the tile rotation). Keep text upright (add 180 degrees when the angle is between 90 and 270).
2. Racer-colored text has poor contrast: light Ability Speed ("Coach" invisible, Third Wheel, Twin, Blimp, Romantic faint), dark (Hypnotist, Legs, Gunk), track labels for dark racers, smudged black halos in the light scatter. Use normal text color plus a color dot, or theme-adjusted colors with 4.5:1 contrast; halo in the panel background color.
3. Heatmaps: no axis titles (which axis is the racer, which the opponent); the legend sits far right and below the fold (only the top end visible); dark neutral middle is muddy. Add axis titles, a horizontal legend with min/0/max above the grid, panel background as the neutral color.
4. Ability Speed has no legend, side headers or x-axis units.
5. Simulator start and finish: names of six racers on tile 0 pile up; the Goal tile overlaps the Start tile at an angle; at race end the centre still shows the last roll; rank badges are tiny. Fan out stacked racers, give the finish its own tile, show a winner card at the end.

Further:
- Dashboard: 15 similar tabs; add group captions. Dark charts have no card background, light ones do.
- Overview: right-align numbers with fixed decimals; maybe inline bars.
- Global: duplicated section and chart titles; histogram x labels above the bars; no hover help for metric names.
- Environments: board names wrap to 3 lines; "Boards" white vs twist heading purple; Σ columns need a gap or border; ~60 px empty space above; row labels ~9 px.
- Filters: "Racer count(s): All (3)" reads as 3 racers, rename to "Player counts"; tiny expand arrow on Advanced Combination Filters.
- Raw Data: no race separator or id; snake_case headers; no sideways-scroll cue; search far from the table.
- Track: warp tiles show the target instead of their own number; solid vs dashed warp lines unexplained; current-racer ring too subtle; chip and corner markers look alike; track and log stay dark in the light theme (decide on purpose).
- Event log: "INFO" and the debug prefix waste ~25 % of the width; the red dashed "CURRENT STEP" marker looks like an error; low-contrast dimmed lines; awkward wrapping.
- Sidebar: "Turn 15 / Step 26/94" is confusing; disabled start-tile arrows look enabled.

Partly inaccurate (reviewer only saw static shots): heatmap columns are all labeled (half of them at the bottom); hovering a cell already shows racer, opponent and value; table headers already show the sort arrow.

Keep: Global small multiples with one shared player-count legend; the big centre dice roll and highlighted racer card; colored warp tiles with matching arcs; the one-line filter summary.

## Round 5: status

**Done:** upright track text; racer names in the theme text color (charts: halo in the background color; track: light text with a dark outline; Ability Speed: color dot plus name); heatmaps: "Rows / Columns" captions and an HTML legend (low end, 0, high end, grey band) above the grid, neutral grey middle in dark mode; Ability Speed: axis, legend and side headers at the top; "Player counts" filter label; right-aligned, tabular numbers in tables; "step N of M" in the playback bar.

**Proposal:** `docs/design_direction.html` (open in a browser): badge palette, type, controls, redrawn race track, event log, plan and open decisions. Not implemented yet.

# Round 6 (items from `analysis_ideas.md`, Round 2 list)

## Done (checked in headless Chrome, dark and light, desktop and 390 px)

- Phone: one-row header (logo, Dashboard, Simulator, theme toggle; Raw Data and Upload hidden below `sm`), nav pills scroll sideways, tables show 3 stat columns per page (‹ 1/3 ›), heatmaps scroll sideways with 90° column labels and no right-hand label column, Simulator order on phones: board, controls, racer strip, log, collapsed "Setup" bar. Reset moved next to the transport buttons, Speed next to the turn label (all sizes).
- Global: histograms over exact turn counts and exact total VP (median marked), one curve per player count for each board (small multiples). Needs the new `value_distributions` field (`analysis/distributions.py`); the old binned fields stay for notebook parity.
- Environments: no grand-total column any more (Σ per board / per player count stays). Players-first order is Mild Mile, Wild Wilds, Whirly World.
- Interactions and Triggers: "Adjust for opponent average" (off by default; subtracts what the opponent does to the average racer), Triggers also has "Show Percentage Shift" (off: triggers per race).
- Heatmap toolbar: info icon first, legend on the right; the Rows/Columns caption moved into the info text.
- Scatter: racer names in their dot colour (falls back to the text colour when the colour is too close to the background), new Preferences tab (player count preference vs game length preference, centred on 0), wheel zoom on both axes.
- Tables: Eliminated % and Rolling Turns % moved to Abilities, Abil +Other / Abil -Other moved to Movement, hover texts with bold and line breaks, equal decimals per column.
- Display names everywhere (Speed Demon, Flip Flop, Doppelgängster, Show-Off, Re-Runner, Mild Mile ...); internal names stay the keys. The simulator log text still shows internal names.
- Ability Speed: the two side headers are centred over their halves.
- Log: level and time prefix only in debug mode.

## Data questions

- **Cheatah** is weak by construction. The right-hand neighbour is modelled as a perfect (equilibrium) guesser, so he is guessed in about a third of his turns (Rolling Turns 66.7 % against about 92 %) and gains about 0.3 tiles less than a normal roll even before that. Switching the solver from rank utilities to distance utilities changes nothing (3,000 Cheatah races each: 0.84 vs 0.80 VP). Human guessers are biased, which the simulation does not model.
- **Mr Dice Guy**: implementation matches the card (no duplicate in 1.6 % of turns). The old accounting measured his chosen number against an average die, so a forced low number counted as a cost although every racer is stuck with a bad die sometimes. New accounting (takes effect with the next batch): chosen number minus the average of his options. One option is neutral, a real choice is extra speed (about +0.67 tiles per turn, a choice exists in 56 % of turns); only the no-duplicate turn is a cost. Even so he is below the median racer in ability speed (old data: net +0.43, rank 53 of 71; 1st place 11.9 % against a median of 18.5 %), so his low win rate is consistent.
- **Dice Sensitivity** is replaced by **Roll Sensitivity**: the share of a racer's VP variation explained by the share of each face it rolled (R squared, 0 to 1). It needs per-face counts (`rolled_1` ... `rolled_6`, new columns in `racer_results`, filled by the next batch; an existing `simulation.duckdb` gets the columns added automatically). Older datasets fall back to the average roll alone. Check on 16,000 fresh races: Sisyphus 0.32, Icarus 0.17, Magical Athlete 0.07 and Skipper 0.03 (both 0.00 with the average roll alone), typical racer 0.03. Cheatah's chosen number is not a roll and is not counted. The table column is "Roll Sens %".

## Open

- Colours for the new racers (manual).
- Design redesign (docs/design_direction.html), waiting for the four decisions.

# Round 7 (analysis_ideas.md, "Round 3")

## Done

- Loading screen: the badge track as the progress bar (five badge colours fill left to right, a token runs along the top), light-hearted messages instead of tech details; errors show a friendly message with the real error behind "Details".
- Racer names in charts: bolder (600), larger (11 px) and brighter text, UI font instead of the default canvas font.
- Player Count / Game Length Pref hover: bold Positive / Negative / Near 0 on separate lines.
- Global: a third block "By Twisty Twirl card and player count" (game length and total VP per card; Fans Demand Chaos is its own group, races with several named cards are skipped, as in Environments).
- Interactions and Triggers: "Adjust for opponent average" is on by default.
- Global filter: "Force twist cards" (race must contain all selected) and "Exclude twist cards" (race must contain none). Boards without twists are dropped when a card is forced and kept when one is excluded.
- Simulator board rebuilt: dark printed board with white rim and black road, checkered finish tile, START and FINISH chips, special tiles in badge colours with large glyphs (VP, +n, −n, TRIP, →n), upright numbers, warp pairs as dotted arcs under the tiles, tokens with unique initials that fan out on shared tiles, pulsing ring and name chip for the current racer, centre board with the die as real pips, the racer, the roll and the twist, and "Across the line" standings once someone finishes.
- Display font (Arial Rounded / Arial Black stack, no download) for the title, tabs, buttons and chart titles; pill buttons with a hard outline, with the offset shadow in the light theme only.

## Design decisions I took (change if you disagree)

- Display face: the system chunky stack instead of Lilita One (no font download).
- Track in light theme: always the dark board.
- Offset shadows: light theme only.
- Heatmap ends: unchanged.

## Speed Demon and Roll Sensitivity

Not a metric bug. Speed Demon's results do not depend on which numbers he rolls: his boost comes from the VP he holds and he dies when he is 4 or more spaces ahead at the start of his turn. In 5,000 replayed races he is eliminated in 33 % (VP 0.07 against 1.58 when he survives), plays only about 4 rolls per race and ends with 0 VP in 65 % of them. Face shares of 4 rolls have no signal, and even the raw face counts only explain 7 % (the typical racer 13 %). The chart text now says so.

## Round 7b: track redesign (rounded rectangle)

- Track is now a rounded rectangle of square spaces (rows and columns chosen from the board length), open on the left like the real board: START top left, FINISH (checkered) bottom left, rounded outer corners, a podium arch in the gap that shows 1st and 2nd as they finish.
- Neutral dark spaces; colour only where a space does something (VP gold, +n green, −n orange, TRIP pink, warp pairs in their own colours, blockers brown). Number or glyph at the top of the space, tokens below it.
- Middle panel: board name in chunky white letters and a small hand-drawn scene per board (meadow, forest, spirals, ribbons and stars), kept to the bottom strip so the info card stays readable. Info card: die with pips, racer, roll; the die is greyed and crossed with "tripped: stands up, no roll" when the racer recovers from a trip, and "skips the move" for other skipped moves.
- Mirror World flips the whole board (start top right, podium right).

# Round 8 (analysis_ideas.md, "Round 4")

## Done

- Mobile: hidden scrollbars on every sideways-scrolling area, racer status cards in a compact 3-column grid above the board, much smaller cards (one line for name and status marks, one for tile and VP).
- Simulator config: racer search (type to filter, Enter or pick to add), drag and drop turn order, the arrows next to each racer now change the start tile (native number spinners removed), starting VP with − and + (request field `start_vps`, applied after the scenario is built; not part of the shared link), collapsible Second Wind Twists section with hover texts.
- Board: corners now sit in the corners (corner spaces 12 and 15 as the real corners, the START tile is wide, spaces 13 and 14 are stretched over the height of the board, FINISH bottom left), warp pairs as striped ribbons with spiral portals on the tiles, racer pieces with their own outline and second colour again, FINISH as a checkered frame instead of a full checkerboard, the twist trigger gate drawn between the two spaces it separates, hover texts for the twist cards on the board (one to three) and for the gate.
- Global: sub-tabs Dynamics, Distributions, By board, By twist card, Twist combos; the board and twist charts show the distribution over all races as a grey area.
- Sub-tabs everywhere: Scatterplots, Ability & Environments (Ability Speed, Environments, Twist combos), Global, Interactions (Matchups, Triggers), Tables, Racer specials.
- Twist combos (Global: searchable, sortable table; Environments: racer heatmap with search and paging, 18 combinations per page), draw order matters unless "Ignore draw order" is on. Computation is cheap (about 0.3 s for 60,000 races); there are about 100 ordered combinations and 55 unordered ones.
- Racer specials tab: Magical Athlete (VP per extra roll of each number; needs a batch with face counts), Bite Mark and Mouth (who gets eliminated more often when they are in the race, eliminated racers per race), Stepdad (win rate of the racer seated behind him against its usual win rate).
- Racer hovers: power text on heatmap axis labels (rows and columns), scatter and ability tooltips, table racer cells and the simulator racer cards (text generated from docs/racers.md by `scripts/generate_racer_texts.py`).

## Roll sensitivity

The chart you looked at runs on a dataset without per-face counts, so it only sees the average roll and Magical Athlete, Skipper and Speed Demon sit at the typical value there. Skipper reacts to other racers' 1s and Speed Demon to the VP he holds, so even with face counts they stay near typical; Magical Athlete only rises modestly (about 0.07 against 0.03), because each number helps in some races and hurts in others. Racer specials shows the per-number effect for Magical Athlete once the new batch is in.

## Round 9

- Sub-tabs: a bordered pill with a chevron right after the active main tab (dark theme contrast).
- "Racer specials" became "Fun facts": small fact cards (Magical Athlete's best roll, Bite Mark and Mouth eliminations, best and worst seat behind Stepdad, plus fastest, longest and shortest racers) instead of charts and tables.

# Round 10: scatterplots reworked (see the analysis in the chat)

New set (all scale-free, VP relative to the race average, field effect subtracted where it applies):
- Reliability: Avg VP x Swinginess (VP spread divided by the field's spread at the same average).
- Dice vs Power: Roll Sensitivity x Ability Speed (racers with under one real roll per race are hidden).
- Power profile: Fires when behind x Ability payoff, with the field's trend line.
- Momentum: Seat lift x Lead lift. Mid-Game Bias had a unit bug (snapshot at about 14 % of the race instead of 66 %); fixed in `simulation/metrics.py`. The position log counts every racer's turn, so 66 % is now 66 % of the last logged turn.
- Excitement and Preferences unchanged.
- Tables: Overview has Swinginess instead of Consist%; VP has Roll Sens %, Seat Lift, Lead Lift; Abilities has Ability Payoff and Fires When Behind.
- New stored column `avg_rank_frac` (mean rank over the race, 0 = leading). `racer_results.parquet` of the finished batch was recomputed with `recompute_aggregates` (backup of the old files in /tmp/audit/backup); `simulation.duckdb` still has the old values until the next batch run.
- Not done: the Cheatah and Legs roll sensitivity is hidden rather than fixed; Nepo Baby and Re-Runner have no Power profile point (they never trigger).

## Round 10b

- Power profile: no trend line; plain-language axis titles ("Power fires more often when… ahead / behind", "Extra VP when the power fires a lot"); table columns Going-First Bonus, Lead Bonus, Extra VP When Active, Triggers When Behind.
- Roll Sensitivity now uses how often each number came up (counts) instead of its share of the rolls. For racers that one roll can eliminate (Icarus) the share depends on how long the racer survived, so Icarus was under-measured (0.17, now 0.34; Sisyphus 0.29, now 0.37). The R² itself is independent of the VP scale. A typical racer is now around 10 %.
- Ability Speed headers are centred over their halves again (titles instead of free-floating text) and shortened on phones.

## Round 11: fun facts as small graphics

Eight cards, each a different chart type: Mouth vs Bite Mark (bars; Bite Mark minus its transformation trigger), Stepdad's top 5 (bars), Speed Demon and Icarus (two donuts), Hog Knight's hog for himself vs others (split bar), Magical Athlete per number (columns), Sisyphus final VP (histogram), Mr Dice Guy's chosen number (dice with bars), most annoying powers (lollipops, triggers per turn).

Added from the position logs and trigger counts, no new batch: Blunderdog and Diva forward/backward (share of own turns that began in last place; new columns turns_started_last / turns_started_ahead), Hotel's customers (stops on Hotel's space, column hotel_stops; recomputed into the finished batch with `recompute_aggregates`), Mastermind's calls (a second trigger means the prediction was right, the predicted racer is the winner).

Still open: Cheatah's chosen number and Show-Off's roll totals (per-turn movement also contains tile effects, trips and guessed turns), Doppelgängster's victims (several eliminations per race, the dive turn is not in the position log). These need the exact events, either from a replay of the affected races with extra counters or from telemetry in the next batch.

## Round 12

- Seat lift, lead lift and ability payoff are now divided by the racer's own average VP (floor 0.25) and shown as "% of avg VP" (tables: Going-First Bonus %, Lead Bonus %, Extra VP When Active %). Spoilsport and Lovable Loser are now about equally extreme on Momentum.
- Power profile x-axis flipped: behind on the left, ahead on the right (quadrants Comeback / Snowball / Consolation / Costly).
- Spoilsport's Roll Sensitivity is about 0 by design: his power needs every other racer 5+ tiles ahead, which depends on turn order and the others' rolls, not on his own numbers (Dice vs Power note added).
- Fun facts: Stepdad card is now "Does Stepdad help?" (usual win rate vs win rate after Stepdad); Sisyphus histogram has a y-axis in %, hover share and a label on the tallest bar; Mr Dice Guy has a seventh crossed-out die for turns with nothing to pick (face 0, shares over all turns); Mastermind splits 2nd place into "by prediction" and "the natural way" and shows one decimal.
- Open: "eliminated by" can be derived from race_positions (racer whose turn it was when a position turned null; 163k mid-race eliminations, 79k by the racer itself), needs new racer_results columns plus `recompute_aggregates`, no re-simulation. Cheatah / Show-Off final dice total needs a telemetry column and a re-simulation.

## Round 13

- Roll Sensitivity predictors are now the six face counts plus the six per-roll shares. Spoilsport's power needs him to trail everyone by 5+ tiles, so low rolls do matter (games with 7+ rolls: trigger rate 14 % for an average roll under 3, 5.5 % for 4-5), but counts alone were blind to it because the race ends at the trigger. His score is now ~5 %, still small since the others' positions dominate.
- Fun facts: "Head to head" card bundles Blunderdog, Diva, Hog Knight and the Stepdad stepkid win rate as 100 % bars; Spoilsport joins Speed Demon and Icarus (race cancelled); Favourite meals (Mouth and Bite Mark, share of shared games in which the eater ate that racer); Cheatah's numbers and Show-Off's dice total (need the new columns, cards stay hidden until the next batch).
- New batch columns: `eliminated_by` (racer_id of whoever's turn it was in the first turn the racer is missing from the position log; computed in `compute_race_metrics`, so `recompute_aggregates` fills it for old batches) and `main_roll_totals` (INTEGER[], base value of every main roll, only for Cheatah and Show-Off, set in telemetry; needs a new batch). Cheatah's guessed turns have no roll event; they are counted from `skipped_self_main_move` as face 0.

- Boot: the first dashboard analysis now runs behind the loading screen (boot is 0-90 %, the analysis fills the rest), and `DashboardView` starts with that result, so the "Aggregating data..." placeholder no longer shows on first load. A failed first analysis falls back to the old path and shows its error in the dashboard.

## Round 14

- Bug fixed: Stepdad's win rates ignored racers without a finish position (Polars `mean` skips nulls), so they were computed among the two finishers only (~50 %); real overall win rate is ~20 %. `compute_stepkid_wins` now counts non-finishers as losses and adds `elsewhere_win_rate` (same racer, Stepdad in the race but not directly in front). Stepdad card: 40.0 % vs 15.9 %, x2.51.
- Blunderdog and Diva are correct but near 50 %: "last place" includes ties (as in their cards), everyone starts on tile 0, so a typical racer is last 44 % of its turns (shown in the card caption via `last_place_baseline`). Hog Knight's 52/48 follows from the hog being passed around (+2 per ride).
- "Heads or tails?" card (Blunderdog, Diva, Hog Knight and the Stepdad rows "Stepdad in front" / "Stepdad elsewhere", ratio in the caption), Gunk added to the annoying powers, Sisyphus histogram without y-axis and with one "9+" bar for scores under 1 % each, Hotel / Mouth / Bite Mark in one wide card with power uses per race (`ability_uses_per_race` replaces `eaten_per_game`).
- Nine cards once the next batch has run: Heads or tails, How their races end, Magical Athlete, Sisyphus, Choosy racers (Mr Dice Guy + Cheatah), Show-Off's dice total, Most annoying powers, Mastermind, Hotel / Mouth / Bite Mark. Show-Off and Cheatah stay hidden until `main_roll_totals` exists.

## Round 15

- Tables: Extra VP When Active % and Eliminated % moved from Abilities to the VP table.
- Global: "Abilities triggered in a race" is a third distribution (new `total_race_triggers` in `dist_raw`, series "triggers"), shown next to game length and total VP on Distributions. By board and By twist card show one metric at a time, picked with a switch in the card header (Game length / Total VP / Abilities triggered). Twist combos table gets an "Avg abilities triggered" column (no switch, it already shows all metrics).

## Round 16

- Fun facts trimmed: captions removed or cut to a few words (long explanations moved into hover hints on the card title).
- Stepdad is one row in "Heads or tails?" (bar widths are the win rates with Stepdad in front vs elsewhere, ratio in the label). Mr Dice Guy and Cheatah share the dice with one bar each in their racer colour (lighter if both have the same colour). Magical Athlete shows dice under its columns. "Final score" compares Sisyphus, Lovable Loser and Streaker (`vp_distributions` replaces `sisyphus_vp`, scores under 1 % of games at either end are merged into "≤N" / "N+"). Hotel, Mouth and Bite Mark now use the same rose chart side by side.

## Round 17

- Roll Sensitivity rebuilt: R² of VP on the share of rolls per number (1-5), after taking out race length and player count (`total_turns`, `racer_count`). The old predictors included the six counts, i.e. how many rolls the racer made, which is mostly race length: Lovable Loser 0.17 -> 0.01, Hare 0.13 -> 0.02, Streaker 0.38 -> 0.11, Icarus 0.34 -> 0.17, Sisyphus 0.37 -> 0.28. Typical racer is now ~3 %.
- Racers with under 0.25 real rolls per race (Cheatah) get 0 instead of no point; Legs rolls 0.55 times per race (only on boards where walking 5 is bad) and is now measured (0.006). Never-triggering powers (Nepo Baby, Re-Runner) sit at 0 in Power profile.
- Open: Gloth. His 3 VP bonus chance is 54 % with an average roll under 2.5 and 18 % above 4.5, but R² is low (0.03) because the bonus is a coin flip with many other causes. R² understates racers with a noisy yes/no bonus.
- "Dice Rider" corner renamed "Gambler".

## Round 18

- Global: Distributions and By board share one sub-tab ("Distributions & boards"); the metric switch sits in the By board card.
- Fun facts: Dream and nightmare matchups, Best and worst boards, Best and worst twist cards (top 5 each way). Shifts are the opponent- or environment-adjusted relative VP shifts from the interaction matrices; only shifts of at least 4 standard errors count (standard error = the racer's overall VP spread / sqrt(games)), otherwise the extremes of ~5000 matchups would be noise. Needs 100+ games per cell.
- Roll Sensitivity discussion (Lovable Loser): VP by his average roll: 3.05 (under 2.5) -> 2.13 (over 4.5), i.e. -30 %; VP per turn 0.51 -> 0.40. Number of turns explains far more (corr 0.40). Decision on the measure pending.

## Round 19

- Roll Sensitivity is now the VP swing from dice: gap between the 90th and 10th percentile of what the dice alone predict (regression on the share of rolls per number, race length and player count held fixed), divided by the racer's average VP. Typical racer ~55 %, Icarus ~235 %, Sisyphus 55 %, Gloth 57 %, Lovable Loser 22 %. Under 0.25 real rolls per race (Cheatah) = 0.
- `main_roll_totals` now also for Magician and Rocket Scientist, read from `engine.state.roll_state.base_value` after the abilities ran (Magician: the kept reroll, Rocket Scientist: the doubled roll). `dice_totals` replaces `show_off_totals`; Show-Off, Rocket Scientist and Magician share one chart with their average total.
- Fun facts reshuffled: Split decisions (Stepdad: stepkid wins behind him vs in general), VP per race with average VP, Choosy racers with average pick and per-die hover, Mastermind (top 5 calls + pie), Best and worst combinations as one card with three charts, Collectors as three rose charts in one card, Stunner added to the annoying powers. Racer names use the racer colour (when readable on the card).

- Browser crash fix: with the new batch data the first analysis ran Pyodide out of memory (wasm32 limit; "memory allocation of 9546264 bytes failed", surfaced as `JSON.parse` errors). `analyze` now drops `main_roll_totals` and `eliminated_by` before `run_full_analysis` (only the fun facts need them), and `compute_roll_dependence` selects only the columns it needs and runs lazily. Checked in Chrome with the real `results/`: boot plus three re-runs without errors.

- Best/worst combinations: the environment mean was already subtracted (it is ~0), but boards and cards differ a lot in how far they move racers (spread of adjusted shifts: Wild Wilds 0.18, Whirly 0.11, Twisty 0.02; Pinata 0.46 vs 0.1 for most cards), so the extremes piled up there. Cells are now ranked by shift divided by the robust spread (MAD) of everything that shares the same opponent, board or card; the card still shows the plain % shift. Cells also need a shift of at least 10 % of the racer's average VP.

## Round 20

- Tabs: Scatterplots -> Racer Types, Ability & Environments -> Speed & Environments. Racer Types keeps the theme purple, the other tabs use the loading-screen colours (blue, pink, gold, green, orange) for the active tab, the sub-tab pill and the icon of inactive tabs.
- Loading screen: the runtime boot fills 0-50 %; the first analysis has no progress, so the bar is simulated (45 % over 4 s, then creeping up) with the message "Loading the race data…".
- Fun facts: Mastermind shows how often the racer he predicted actually won (best and worst 5) plus the pie; new column `predicted_racer_id` (from the prediction's AbilityTriggeredEvent). Mush's drawn powers are recorded in `copied_racers` (read from the ability at the end of the race) and ranked in "Best and worst combinations" against Mush's average VP in races where it drew any power. Le Saboteur added to the annoying powers (triggers per own turn of that racer). Collectors: Bite Mark's transformation is no longer counted as a meal (1.37 eaten per race instead of 2.21 "uses"), each shows the share of races where it collected nobody. Magical Athlete bars and dice explain what each number does. Stepdad is two rows in the split chart (win rate behind him / same racers overall). Best/worst bars put the names next to the centre line.
- Open: how often Cheatah's guess hit a specific number needs the chosen number from `racers/cheatah.py` (not in any event today); ask before touching racers/.

## Round 21

- Cheatah: `AbilityTriggeredEvent` got an optional `detail` (the number a power chose; permission given for `core/events.py` and `racers/cheatah.py`). Telemetry records the numbers whose guess left no pending override in `guessed_rolls`; together with `main_roll_totals` the card shows each number's pick share and how often it was guessed (faded part of the bar).
- Header logo is the loading screen's track in miniature plus "magsim"; the race count moved to the right. Loading bar: the data part follows the duration of the last load (localStorage `magsim-data-ms`), 6 s on the first visit.
- Stepdad is one bar: [behind him 40 %][gap][all 20 %]. Best/worst combinations use two-line labels and one row of panels on wide screens.
- Batch columns now planned: eliminated_by, main_roll_totals (Cheatah, Show-Off, Magician, Rocket Scientist), predicted_racer_id, copied_racers, guessed_rolls. After the batch: top/bottom 5 Mush combos in the Collectors card.

## Round 22

- Roll Sensitivity (final): adjusted R² of a lightly ridged regression of VP on, per game, the share of the racer's dice per number, whether each number came up, and how often (18 inputs; Mr Dice Guy also gets his turns without a duplicate). No race-length control, games without a roll count (zeros), races with the Randomness Ceased twist are left out. Falls back to the kept main-move faces (`rolled_*`), then to the average roll, for datasets without `dice_*`.
- New batch column set `dice_1..6`: every die a racer rolls for any reason (rerolls, duels, extra dice, The Hose, Show-Off), counted in `roll_die()` through `GameEngine.on_die_rolled` (permission given for engine/roll.py and game_engine.py; rejected Party Pooper 6s are not counted, forced and fixed values are). `rolled_*` stays as the kept main-move face for the dice cards.
- Checked in Chrome with 6 extra columns of synthetic dice data: analysis fits in memory, first load ~10 s, three re-runs fine.

- Cheatah card: the crossed-out die (share of his picks that were guessed) is back; averages for Mr Dice Guy, Cheatah and the dice totals now count turns without a move (no pick, guessed, bust) as 0. Datasets without `guessed_rolls` estimate the guessed share from his skipped main moves (which also include tripped turns, so slightly high) until the new batch is in.

## Round 23: one colour system

- `web/src/utils/palette.ts` is the single source: the five loading-screen colours (`BRAND`), the colour-blind-safe good/bad pair and heatmap ends (`DIVERGING`, unchanged values), series colours (`SERIES`), and helpers that keep a colour's hue but shift its lightness until it reads on the current background (`readableText` for text at 4.5:1, `visibleMark` for bars and dots at 3:1). Loading screen, logo, tabs, fun facts, charts and the log all import from it.
- Racer colours: `magsim.web.colors` keeps the hand-made palettes and gives every racer without one a fallback picked with a stable hash (was Python's randomised `hash()`, so those racers changed colour on every page load). Missing racers still go into `core/palettes.py`.
- Colour-blind check (Machado simulation, Lab distance): never pair green with orange or gold with orange as category colours. Player counts are now light blue / gold / dark blue, the ability bars blue / gold / red / dark blue, outcome donut gold / silver / grey / red / blue.
- Log: the colours are the brand colours lifted towards white (all at least 4.9:1 on the dark terminal), moves and VP gains green, errors and losses orange, abilities blue, boards pink, warnings and modifiers gold.
- Not migrated: the simulator board and token art (`RaceTrackSVG`, `boardScenery`).

- Mush (corrected): the Collectors card now has two more round charts, Mush's best and worst pairs of powers by average VP in the races where he drew both (slice colour fades from one racer's colour to the other's, hover shows the number of races). The single-power ranking in "Best and worst combinations" is gone. `copied_racers` is enough, no new tracking. Pairs need MIN_COMBO_GAMES = 30 races; with ~17.7k Mush games and ~2 draws per game there are only ~20 races per possible pair (2,415 pairs), so a batch of this size will show few pairs. A Mush top-up (about 26k Mush games for 30 races per pair, about 100k for pairs that differ by 0.75 VP at 4 standard errors) would fix that.

## Round 24: Mush top-up

- Bug found in the Nov 25 batch: `copied_racers` was read when the race ended, but racers that finished or were eliminated have lost their abilities by then, so Mush's draws were missing in 71 % of his games (every game where he finished or was eliminated). Replaced by `drawn_powers`, updated each time Mush draws (and `[]` for Mush without a draw); the old column stays unused. Mush pairs are computed only from rows that have `drawn_powers`.
- `required_racers` in the batch config: those racers are in every game, the rest of each team is drawn from the pool. `configs/mush_only.toml` uses it for Mush in every lineup (100,000 games, all boards, 4/5/6 players). Those games are never merged into the main results (Mush would go from 7 % to ~34 % of all races and tilt every other number); `magsim batch --results-dir` writes them to `results_mush/`.
- **One command for a full new batch: `uv run poe batch`** = `batch-main` (twisty_oversampled, replaces `results/`) + `batch-mush` (replaces `results_mush/`, seeds from 10,000,000) + `mush-pairs` (merges Mush's games from both runs, each game once, into `results/mush_pairs.parquet`: one row per pair of powers with games and summed VP, ~10 KB). **`uv run poe mush`** runs only the last two when the main batch already exists. Then `uv run poe web-build` as before: `prepare_web_assets` ships the table as `mush_pairs.zstd.ipc` (manifest key `mushPairs`), the worker loads it next to the main data, and the Collectors card ranks the pairs from it regardless of the dashboard filters. `release-prep` copies it into `docs/results` (committed, so the GitHub Pages build has it); `.github/workflows/deploy.yml` needs no change. Datasets uploaded in the dashboard have no pair table: their Mush charts use their own Mush rows. Without the file (older data) the pairs come from the Mush rows of the loaded results.
- With the fix Mush draws 2.3 powers per game (3.2 distinct pairs): 25k Mush games give ~33 races per pair, 100k give ~130, 200k give ~265 (2,415 pairs).
- The other new columns were checked on the finished batch: `predicted_racer_id`, `main_roll_totals`, `guessed_rolls`, `dice_*` and `eliminated_by` are filled equally for racers that finished or were eliminated.

## Round 25: Fun facts bottom rows, Mush card

- At xl the last cards sit in their own 3-column block (`bottom` wrapper, `contents` below xl so small screens flow as before): row A Most annoying powers | Mastermind (one column now, bar lists beside the donut from 2xl) | Collectors; row B Best and worst combinations (two columns, panels side by side from 2xl, tighter diverging axis) with Collectors continuing; row C full-width Mush card. `Card` has a `placement` prop for the explicit grid classes.
- Collectors: only Hotel, Mouth and Bite Mark, one rose per row in the tall column. Mush moved to its own card: three roses (best pairs and worst pairs by average VP, best pairs by share of races finished 1st or 2nd; at least 30 races, up to 5 each) plus a sortable table of all pairs (races, average VP, top 2 %), 10 per page; pairs under 30 races have their count muted.
- Data: `mush_pairs` gets a `top2` column (games of the pair where Mush's `finish_position` was 1 or 2); it is only written when the results have `finish_position`. New DTO `MushPairDTO` and `FunFactsDTO.mush_table` (all pairs, best average first, `top2_rate` null without the column). `mush_combos` stays in the DTO (the analysis function is still tested) but the frontend no longer uses it.
- `top2` appears only after the next `uv run poe mush`; until then the Mush top-2 rose and the Top 2 % column are hidden.
- Removed the unused `mush_combos` DTO (`MushComboDTO`, `compute_mush_combos`, `MIN_COMBO_GAMES` and their tests); the minimum of 30 races now lives only in the frontend (`MIN_PAIR_GAMES`).
- Mush charts skip pairs whose power already appears higher in the same ranking (Sisyphus filled the whole worst list); synergy ranking was tried and rejected as it mostly surfaces noise (2,400 pairs, ~110 races each; only 7 pairs beyond 4 standard errors).
- The pairs table has a racer search (either racer's name, case- and space-insensitive; filters before sorting and paging).
- Fun Facts card subtitles and hover hints now live in an info icon next to the title (`InfoTip` component).
- Fun Facts polish: Collectors and Mush roses have their title as a heading with an info icon (the caption text moved there; "Hotel guests", "Mouth victims", "Bite Mark victims", "Best pairs VP", "Worst pairs VP", "Best pairs, top 2") and bigger roses/Mastermind donut; Mush card renamed "Mush picks without repeat"; Mastermind drops "how his games end" and both bar lists share a fixed name column (`labelWidth`) so the bars line up; VP per race and Dice totals have less dead space under the axis title and more room between the legend and the top value label.
- Fun Facts: charts use the SVG renderer (`renderer="svg"` prop on `EChart`, canvas stays the default elsewhere) for crisp text on high-DPI screens; Mastermind bars show the games he predicted each racer (the existing `games` field) as muted text next to the percentage and in the hover; the Mush table has search and pager in one toolbar row; Mastermind's "other" donut slice uses his racer colour.
- Glossary modal (BookOpen button next to the theme toggle in the header): all 72 racer cards (base game, Second Wind) and 12 twist cards, searchable by name and ability text with jumps to each section; `web/src/utils/racerGlossary.ts` is generated from `docs/racers.md` by `scripts/generate_racer_texts.py` (also still writes `racerTexts.ts`); racer colours come from `datasetMeta.racer_colors`. The Pinata twist card now shows as "Piñata" everywhere (`displayName`; internal key unchanged).
- Glossary: flavor text removed (generator, `RacerGlossaryEntry`, UI); new `decision` flag per entry (`racers_with_decisions()` in `magsim.analysis.filters`, the complement of `get_automatic_racers()`), shown as a Zap (automatic) or GitFork (decision) marker on each simulated racer card, with a legend under the search bar; `tests/test_racer_glossary.py` checks the flag against the ability classes and the committed `racerGlossary.ts`. Fun facts is now the first dashboard tab and the default view on load.
- Global lost the "Distributions & boards" sub-tab: the global distributions (game length, total VP, abilities triggered) moved into Dynamics, the per-board distributions into "By board & twist card" (formerly "By twist card"), above the per-twist-card ones.

## Round 26: category colours

- Why: the player-count series (light blue / gold / dark blue) clashed on the dark theme, where `visibleMark` lifts the dark blue to a vivid blue that looks like the light blue; the ability bars had the same blue/blue pair. Gold and silver are the 1st/2nd place colours (outcome donuts, Mastermind), so they are no longer used for other categories.
- New `CATEGORY` colours in `web/src/utils/palette.ts` (Machado check, min pairwise distance about 47 for the triple, 34 for the quad): orange `#fd5a10` (brand), purple `#9b6ad8`, teal `#2bb5a0`, lime `#b5d334`.
- Player counts 4/5/6 are now orange / purple / teal. Ability bars: + Self teal, - Self purple, + Others lime, - Others red. `DIVERGING.strongGood` is unchanged (heatmaps, gain/loss).
- Player-count colours now go through `visibleMark` for the current theme (`playerCountColor` in `chartOptions.ts`), in both grouped bars, the board curves and the legend swatch, so chart and legend show the identical colour on dark and light.

## Ideas

- Racer attribution radar (subtab of Speed & Environments): axes player count, opponents, board, twist card, dice; "unexplained" (median 75 %, range 49–88 %) as a number beside the chart, not an axis. Per axis: adjusted R² of the racer's VP on that factor group (parts sum to about the joint R², so they are additive). Raw values make racers look alike (twist or dice is the biggest axis for 69 of 71; mean cosine similarity 0.89), so normalise: either divide by the median racer (typical racer = one ring, floor ~1 % so board/player-count noise is not blown up) or rank-based (percentile per axis, tidy but loses how far outliers stick out). Outliers on the Nov 25 data: twist Scoocher/Romantic/Dicemonger, dice Sisyphus/Icarus/Streaker, opponents LovableLoser/Streaker/Understudy. Ship as a precomputed static table (71 × 6, ignores filters) from `prepare_web_assets`; live compute is ~4.6 s native, likely 15–30 s in Pyodide. Rebuild after the batch with `dice_*` columns (the check used `rolled_*`).

- Implemented in Round 27 as the "Profiles" subtab of Racer Types (rank-based variant, with Seat and the Win % / VP performance axes added).

## Round 27: Profiles tab

- New first subtab "Profiles" under Racer Types (Fun facts stays the default view). One racer at a time (searchable picker, default = highest average VP, racer colour for the polygon): an 8-axis radar (VP, Win % | Players, Seat, Board, Twist, Opponents, Dice) plus an "Explained share" gauge, speed and ability triggers per turn.
- Every axis is the racer's percentile rank among all racers (`(average rank - 0.5) / n`, so strictly inside 0..1). The tooltip lists the raw values and "n of 71" ranks: average VP, share of races won, and for the six factors the adjusted R squared of the racer's final VP on that factor group alone (shares of variance, not effect sizes).
- Factor groups: Players (dummies for 5 and 6 players), Seat (racer_id 0..5), Board (WildWilds, WhirlyWorld, TwistyTwirl), Twist (one dummy per twist card via `twist_group_expr`; no card = all zero), Opponents (presence of each other racer), Dice (`dice_predictors` of `roll_dependence`). The regressions leave out Randomness Ceased races (as `racer_extras` does for roll dependence), so every group and the joint fit use the same races; average VP, win rate, speed and triggers use all races.
- Explained share = joint adjusted R squared of all six groups, clipped to 0..1. The gauge arrow sits at its percentile rank among all racers. Racers with fewer than 50 races (`MIN_RACES`) get no profile.
- Pipeline: `magsim.analysis.profiles.compute_profiles(results, races)` (one covariance pass per racer, groups are sub-matrices of the joint one; `adjusted_r2` and `dice_predictors` in `roll_dependence.py` are now public). `scripts/prepare_web_assets.py` writes `results/profiles.json` (list of `ProfileDTO`, floats rounded to 5 decimals) and adds the manifest key `profiles`. The UI fetches it once in `useProfiles` (ignores dashboard filters); for uploaded datasets or builds without the file the tab only shows "Profiles are only available for the bundled dataset".
- Rebuild the web assets after every new batch so the profiles match the data.

## Round 28: old pooled correlations retired

- The racer VP table no longer shows Dice Sens, Ability Trig Sens, Start Bias and MidGame Bias (`with_racer_extras` keeps only Avg VP, Roll Sens %, Going-First Bonus %, Lead Bonus %, Extra VP When Active %, Eliminated %). The Global > Dynamics charts Dice Dep, Ability Dep, Start Bias and MidGame Bias are replaced by the same methodology as the racer columns.
- New Global definitions, per board and player count (`magsim.analysis.global_sensitivities.compute_global_sensitivities`, joined into `global_dynamics` in `run_full_analysis`; DTO fields `roll_sens`, `ability_payoff`, `going_first_bonus`, `lead_bonus`):
  - Roll Sens: races-weighted mean over racers of `compute_roll_dependence` on the cell (without Randomness Ceased races), racers with fewer than 50 races in the cell skipped.
  - Extra VP When Active: races-weighted mean of each racer's `ability_payoff` computed inside the cell (same racers filter).
  - Going-First Bonus: minus the field-wide least-squares slope of `vp_rel` on `seat_frac` (`field_seat_slope`) divided by the cell's average VP. The per-racer seat lift is relative to the field, so its mean is about 0; the global version uses the field slope.
  - Lead Bonus: field-wide slope of `vp_rel` on `midgame_relative_pos` (`field_lead_slope`) divided by the cell's average VP.
- Parity kept in the analysis layer: `compute_global_dynamics` still computes `dice_dep`, `ability_dep`, `start_bias`, `midgame_bias`, `build_summary_tables` still builds the notebook's VP table, and `racer_stats` still has the old columns, so `tests/test_notebook_parity.py` keeps comparing them. They are only no longer shown, nor in the global DTO / TS type.
- Profiles tab: two-column layout. Left: a 620 px radar (radius 75 %) with one-word axes VP, Win %, xPlayers, xSeat, xBoard, xTwist, xOpponents, xDice (x = explainable VP share); hovering the polygon lists raw value and "rank n of 71" per axis, hovering an axis label shows its one-line description plus raw value and rank (the radar's own `radar.tooltip.formatter`; the label text is rich text, so the plain label is recovered from the formatted name). Right: racer picker, Explained share with a 12 px rank scale and marker, and one card with the racer's glossary text in the racer colour and the Speed / triggers / Races lines as its footer.

## Round 29: Profiles overview with rose charts, detail view, colours

- The Profiles tab opens on an overview of all racers (one card each, 71 now) that fits the visible area without scrolling. `useFitGrid` measures the grid element's width and the viewport height below it (`innerHeight - (top + scrollY) - 20`, re-measured by a `ResizeObserver` on the grid and `body` plus `resize`), then picks the column count with the biggest cards (aspect 1.15 : 1, 6 px gaps, 96 to 260 px wide) whose rows still fit. When nothing fits (small screens) it takes the smallest allowed cards and the page scrolls.
- The ECharts radar is replaced by a nightingale rose (`RoseGlyph.tsx`, plain inline SVG): eight equal 45 degree wedges, VP at the top then clockwise Win %, xPlayers, xSeat, xBoard, xTwist, xOpponents, xDice; radius = percentile rank with a 6 % floor, rings at 50 % and 100 %, opaque wedges with card-coloured gaps. The radar registration (`RadarChart`, `RadarComponent`) is gone from `EChartImpl.tsx`.
- Stat colours: `PROFILE_COLORS` in `utils/palette.ts` (pink, gold, purple, orange, teal, lime, blue, red `#e0353b`), each passed through `markOn` for the theme. Angle identifies the stat, colour only repeats it; the legend sits left in the controls row next to the sort select (default Explained share, descending) and the info tip, which now holds the explanations that used to be two intro lines.
- Each card: racer name in its colour, the rose, and a thin vertical Explained-share scale on its right (marker at the percentile rank, top = most explainable, number above the bar when the card is big enough). One tooltip follows the pointer (wedge: racer, stat, description, value, rank n of N; scale: Explained share and rank).
- Clicking a card opens the detail view in place: back button, previous / next racer in the current sort order, Esc goes back. Left the large labelled rose (value and name per wedge in the wedge colour) with a taller explained-share scale and the "more explainable than N % of racers" line; right the racer card and the list of the eight stats with value and rank. `profileRacer` in `AnalysisPanel` is the opened racer (null = overview) and persists across tab switches; the racer picker is gone.

## Round 30: navigation restructure, fill-the-screen Profiles grid, info icons

- New tab order (`SECTIONS` in `AnalysisPanel.tsx`): Fun facts (default view, orange) | Racer Profiles (theme purple; Profiles, Ability Speed) | Interactions (gold; Matchups, Triggers, Environments) | Racer Maps (blue; Reliability, Dice vs Power, Power profile, Momentum, Excitement, Preferences) | Global (pink; Dynamics, By board & twist card, Twist combos) | Tables (green). "Racer Types" is now "Racer Profiles" and loses the six scatterplots, which form "Racer Maps"; "Speed & Environments" is gone (Ability Speed moved to Racer Profiles, Environments to Interactions). View ids are unchanged; only the section ids changed (`scatter` -> `racerprofiles` + `racermaps`, `abilityenv` removed). The section is derived from the selected view id, so selection and `profileRacer` are unaffected by the move.
- Profiles overview: default sort is average VP (high to low); Explained share stays as an option. `useFitGrid` now fills the whole free area: for each column count the card width comes from the full width, the card height from the remaining viewport height divided by the rows (kept between 0.85x and 1.5x of the width), and the column count with the biggest rose (`glyphSize`, passed in by `Profiles.tsx`) wins. The 260 px card cap is gone; the 96 px minimum card width and the scroll fallback stay.
- Profile detail: the stat list is a compact auto-width grid (dot, label, value, then "rank n of 71" right after the value, muted).
- Global: the notes under the Dynamics and By board & twist card charts (Roll Sens ... definitions, Distributions, Grey area, Twist cards) moved into an `InfoTip` right after each card title; the visible text blocks are removed.

## Round 31: Distributions subtab (Racer Profiles)

- New view `distributions` ("Distributions", second view of Racer Profiles). Unlike the Profiles roses it FOLLOWS the dashboard filters: `analyze` computes `racer_distributions` over the filtered `racer_results` (`magsim.analysis.racer_distributions.compute_racer_distributions`, pure Polars, one `group_by` per distribution; only `racer_name`, `final_vp`, `finish_position`, `eliminated`, `ability_trigger_count` are read, so the heavy-column drop in `analyze` is irrelevant). Racers with fewer than 50 filtered races (`MIN_RACES`) are left out of `racers`; the field is every filtered row, small racers included.
- DTOs (`RacerDistributionDTO`, `RacerDistributionsDTO` in `schemas.py` / `api.ts`, field `racer_distributions` on `DashboardAnalysisDTO`): `vp_labels`, `placement_labels`, `trigger_labels` define the bins; each racer row has `races`, share lists `vp`, `placement`, `triggers` (aligned with those labels, rounded to 4 decimals), `mean_vp`, `mean_triggers`; `field` is the same row for all racers pooled (`racer_name` "All racers"), null without data.
- Bins: VP = at most -1, 0..9, 10+ (as `vpHistogram`). Placement = 1st, 2nd, Did not finish, Eliminated, over ALL of the racer's races (shares sum to 1): eliminated first, then `finish_position` 1 or 2, else Did not finish (the data only records places 1 and 2; everyone else has a null place). Same classification as `compute_outcomes`. There is no mean place; the Placement overview shows the racer's 1st-place share next to its name and the detail chart has no average line. Triggers = 0..cap-1 and "≥cap" where cap = pooled 99th percentile of `ability_trigger_count` (at least 1), one axis for all racers.
- UI (`Distributions.tsx`, `DistributionDetail.tsx`, `DistributionBars.tsx`, `DistributionTip.tsx`, `useChartBox.ts`, `charts/distributionCharts.ts`; plain inline SVG): overview with a VP | Placement | Ability triggers switch, sort (metric average, high to low, or name), cards on `useFitGrid` with the racer's bars, the field as a grey outline and a dashed average line (labels only when the bins are wide enough), one shared tooltip (racer share vs field share, averages). Detail: same navigation as Profiles (back button, previous / next, Esc); racer card with glossary text and a stats line, then all three charts in one row (stacked below 1024 px) sized to the free viewport height, field as a grey area, dashed average lines with labels ("Hotel 2.2 VP" / "all 1.5 VP"), y axis in percent, per-bin tooltip. `distRacer` in `AnalysisPanel` holds the opened racer and persists across tab switches. The explanation is in an `InfoTip`.
- Tests: `tests/test_racer_distributions.py`.

## Round 32: final tile column and tile placement bins

- New `racer_results.final_position` (BIGINT, last in `RacerResult` and `LATE_COLUMNS`): the tile a racer stands on in the last logged turn (`compute_race_metrics`, step 7, from the position log; `runner.py` sets it to null for eliminated racers). Finishers keep their position in the log, so theirs can be 30 or more. Season Finale: the position log stops after race one, so the value is the tile at the end of race one (null if eliminated in the final race). Needs the next batch; older datasets lack the column.
- Racer distributions: the VP histogram is gone (`vp`, `vp_labels` removed; `mean_vp` stays). With `final_position` present (any non-null value) placement has 33 bins: `1st`, `2nd`, tiles `29` down to `0`, `Eliminated` (eliminated first, then finish position 1 or 2, else the survivor's tile, clipped to 29). Survivors with a null tile are left out of that racer's shares; `races` still counts them. Without the column the old four bins are used. `RacerDistributionsDTO.tile_bins` tells which list `placement_labels` holds.
- Tests: `tests/test_final_position.py`, `tests/test_racer_distributions.py`.

## Round 33: Distributions subtab and final_position dropped

- By decision, the Distributions subtab (Round 31) and the `final_position` column with the tile placement bins (Round 32) are gone. Racer Profiles has the views Profiles and Ability Speed again; `distRacer` and the `Distributions` / `DistributionDetail` components are removed. The `simulation` changes for `final_position` were reverted and `tests/test_final_position.py` deleted.
- The ability-triggers-per-race distribution stays and moved to the Profiles detail view: a card "Ability triggers per race" under the stat list (`TriggerDistribution.tsx`; chart in `DistributionBars.tsx` as `TriggerHistogram`, tooltip in `DistributionTip.tsx`, sizing from `useChartBox.ts`). Bars in the racer's colour, all racers as a grey area, dashed mean lines for the racer and the field, per-bin tooltip. It follows the dashboard filters (unlike the roses); the `InfoTip` says so. A racer with fewer than 50 filtered races gets a muted note instead of the chart. The Profiles overview is unchanged. `AnalysisPanel` passes `analysis.racer_distributions` through `Profiles` and `ProfilesReady` to `ProfileDetail`.
- DTOs reduced: `RacerDistributionDTO` = `racer_name`, `races`, `triggers`, `mean_triggers`; `RacerDistributionsDTO` = `trigger_labels`, `field` (null without data), `racers`. Only `racer_name` and `ability_trigger_count` are read. Bins unchanged: 0..cap-1 and "≥cap" with cap = pooled 99th percentile (at least 1); shares rounded to 4 decimals. Tests: `tests/test_racer_distributions.py` (triggers only).
- Follow-up: the comparison to all racers is dropped. The chart shows only the racer's bars; the grey field area, both mean lines and the field label are gone, and the racer's average is plain text in the card header ("average 2.7 per race"). The tooltip is one line ("Hotel · 3 triggers · 11.2% of races"). `field` removed from `RacerDistributionsDTO` / `RacerDistributions` (and `FIELD_NAME`); the cap is still the 99th percentile pooled over all filtered rows.

## Round 34: responsive shell fixes (frontend only, not yet verified in a browser)

- Header (`App.tsx`): logo, nav and right group are `shrink-0`; the race counter shows from `lg`; the "magsim" wordmark is screen-reader-only below `md`. Below `sm` only Dashboard and Simulator stay in the nav; Raw Data, Glossary, theme and Upload Dataset move into the new `components/OverflowMenu.tsx` (trigger 40 px, `role="menu"`, arrow/Home/End keys, closes on Escape, Tab, selection and outside click). From `sm` to `lg` Glossary / theme / Upload are icon-only (aria-label + title); labels return at `lg`.
- Tabs (`AnalysisPanel.tsx`): section tabs are one non-wrapping row; the active section's views are a separate full-width pill row below (`SubTabs`, section colour kept, chevron removed). Both rows scroll horizontally with hidden scrollbar, edge fades (new `components/ScrollFade.tsx`) and scroll the active tab into view; buttons are 36 px tall at `max-sm`.
- Filters bar: the toggle is its own full-width, 40 px row on phones and the summary wraps; stale hint and Run Analysis share a second row; open panel uses full-width selects and 40 px controls. `MultiSelect` closes on Escape and uses `pointerdown`.
- `DatasetUploadModal`: `role="dialog"`, `aria-modal`, `aria-labelledby`, Escape and backdrop close (ignored while loading), first file input focused, body scroll locked, 40 px close button. State now resets on every open. `GlossaryModal`: 40 px close button on phones, no search autofocus on coarse pointers.
- `DataTable`: visible "Columns a–b of n" pager with a "More columns" button, the row count always shown; inner vertical scroll only from `sm` up, horizontal scroll with `ScrollFade` below; first column sticky (wraps, max 55vw on phones); header help opens on tap on hover-less devices, on keyboard focus (label is focusable) and closes on outside tap / Escape.
- Heatmaps: container uses `ScrollFade` plus a "Scroll sideways" note on phones; the colour legend shows at all widths (own row below `lg`); `Switch` is 36 px tall on phones. The chart's own top margin (in `chartOptions.ts`) was not touched.
- `InfoTip`: invisible ~34 px hit area, popover max width `min(20rem, 100vw - 24px)`, hover tracked only for mouse pointers so a tap toggles it. The local hover-only tip in `AnalysisPanel` is replaced by it (popover is 20 rem wide now, was 28 rem).
- Raw Data and Simulator: search, selects, pager, playback buttons and slider are 36-40 px on phones; log "TURN" and "CURRENT STEP" labels and racer card text are at least 11 px (badges 10 px).
- Analysis progress bar: `features/dashboard/AnalysisProgressBar.tsx`, rendered by `DashboardView` below the filter bar whenever `useDashboard().running` is true (initial run when not seeded, and every Run Analysis). `analysisTiming.ts` keeps `{ms, races}` of the last completed analysis in localStorage (`magsim-analysis-timing`; also written by `App.tsx` after the boot-time analysis) and estimates `ms / races * upcoming races` (upcoming = last analyzed count, else `meta.race_count`; plain last duration if the count is unknown; 5.5 s per 250,000 races without any measurement; clamped to 0.8-60 s). The bar eases out to 95% over the estimate, then creeps towards 99% with a "Still working…" hint after 1.15x the estimate, jumps to 100% when the result arrives and fades out (500 ms). Charts are dimmed to 60% while running (`aria-busy`); Run Analysis was already disabled while running. The upcoming race count is not known before the run, so a run with a much narrower filter is estimated at the last run's duration.
- Header counter reads "N races simulated" (from `lg`) with a title explaining that errored races are left out; the filter bar keeps "races analyzed".
- Tablets: every `max-sm:min-h-*` / `min-w-*` / `h-9` touch size now also has the `pointer-coarse:` equivalent (tabs, sub-tab pills, header buttons, filter bar, switches, selects, tables' search, Raw Data, simulator controls, modal close buttons), so coarse-pointer tablets get 36-40 px targets and mouse desktops are unchanged. The roster row micro buttons in the simulator config panel keep their phone-only padding.
- Racer colour dots in `DataTable` and the simulator racer cards have a 1 px `slate-500/40` border (config panel roster dots already had one).
- Environments heatmap dead space at <= 1024 px: the part in the container (legend on its own row) is as tight as it gets; the rest is the chart option's axis chrome (`chrome` / `staggerHeight` / `groupHeight` in `buildHeatmapOption`, `charts/chartOptions.ts`), which the shell does not own.

## Round 36: plain table headers, % in cells, Race feel

- Frontend only: Python column names are unchanged (`tests/test_racer_extras.py` and `tests/test_notebook_parity.py` assert them), so renaming happens in `columnHelp.ts`: each `COLUMN_HELP` entry (keyed by the engine's column name) has a `label` with the plain header and a help text that matches it.
- `DataTable`: a column whose engine name ends in "%" (`isPercentColumn`) is shown with a % sign in every cell and exactly one decimal; its header loses the "%" (a `label` wins, else `plainHeader`). Values stay numbers, so sorting is numeric. Other columns keep their own decimals (2 for most). The Mush pairs table shows "Top 2" with a % sign and "Avg VP".
- Tables > Dynamics is now "Race feel" (label only; view id `dynamics` and the Global "Dynamics" view are unchanged). Captions in `tableTabs.ts` use the same names as the headers.
- Twist combos: "Combination", "Races", "Game length", "Total VP", "Abilities triggered", with their own help map `TWIST_COMBO_HELP`.
- Headers shown (engine name in brackets where it differs):
  - Overview: Racer, Avg VP, Swinginess, 1st place [1st%], 2nd place [2nd%], Game length [Avg Game Len], Races [# Races]. Without racer extras: Racer, Avg VP, Consistency [Consist%], 1st place, 2nd place, Races.
  - Movement: Racer, Speed [Speed (Raw)], Ability speed [+Rel Abil Speed], Own push [Abil +Self], Own setback [Abil -Self], Pushes others [Abil +Other], Sets others back [Abil -Other].
  - VP Analysis: Racer, Avg VP, Roll sensitivity [Roll Sens %], Going-first bonus [Going-First Bonus %], Lead bonus [Lead Bonus %], Extra VP when active [Extra VP When Active %], Eliminated [Eliminated %].
  - Abilities: Racer, Triggers / turn [Trig/Turn], On self / turn [Self-Targ/Turn], On own turn / turn [OwnTurn Trig/Turn], Triggers caused, Rolling turns [Rolling Turns %], Triggers when behind.
  - Race feel: Racer, Volatility, Spread, Field triggers / racer [Race Trigs], Trip rate [Race Trip%], Player count preference, Game length preference.
  - Twist combos: Combination, Races, Game length, Total VP, Abilities triggered.

## Round 35: chart and content responsive fixes (frontend only, not yet verified in a browser)

- Charts follow their container: `EChartImpl` container has `min-width: 0` and `contain: inline-size`, so a chart that measured itself wide can no longer keep a grid track wide after the window shrinks. Every grid in `FunFacts.tsx` starts with a `grid-cols-[minmax(0,1fr)]` track (outer grid, Mastermind, Collectors, Best and worst, Mush) and its cells and cards are `min-w-0`; the Choosy dice row wraps.
- All ECharts tooltips with a `tooltip` option get `appendToBody: true` (merged in `EChartImpl`, also into the `baseOption` of responsive options), so they are never drawn under neighbouring charts or clipped by `overflow-hidden` cards. Colours were already explicit hex values, not CSS variables.
- Fun facts: "Split decisions" is now plain HTML (`SplitRows`): percentage inside a segment only from 6 % of the bar, segment names in a legend under the bar, name above the bar on phones; `buildSplitRows` is removed. "How their races end" (`OutcomeDonuts`) puts the shares inside the rings and enables a tooltip below 560 px, outside labels with `hideOverlap` above. Single roses (`buildRoses`) take their measured size, shrink so labels fit and wrap long names over two or more lines. Mastermind game counts use a readable muted colour.
- Profiles overview: `fitGrid` relaxes the minimum card aspect (0.85, 0.7, 0.55) before giving up; below 640 px it uses two big columns and the page scrolls. Cards drop the explained-share scale when the rose would be under 44 px beside it; its number is 11 px (hidden below 72 px roses). The controls row is sticky from `sm` up, below the sticky page header (measured). Full racer name in the card `title`. Wedge and scale tooltips use pointer events.
- Profile detail: stacks below `lg`; below `xl` the explained share is a short horizontal bar (`ShareBar`) under the rose instead of the tall vertical scale. Outside labels are sized from the measured rose width (11 to 13 px, never smaller) and show only the stat names on narrow widths (values are in the stat list). Header wraps into two rows on phones, "Esc to go back" is hidden on narrow and coarse-pointer devices, arrows are 40 px, wording is "more explainable than N% of racers" with balanced wrapping. Taps on wedges, the scale and the ability-trigger bars show their tooltip on touch; a press elsewhere hides it (`useDismissTip`).
- Ability triggers chart: tick labels keep the first and last bin and drop the one before the last when too close.
- Global: one shared metric switch and Players legend above both "by board" and "by twist card" cards; histogram and curve y axes end on a round tick (no stray extra top label); per board / card chart a "median 26 · 31 · 36" line in the player-count colours; the curves use the legend's colour for each count. Dynamics x labels are tilted when a category is narrower than 42 px; distribution x labels sit at a regular round step computed from the chart width. These charts are measured with `useWidth` (`SizedChart`).
- Racer maps: `buildQuadrantOption` uses a responsive (`baseOption` + `media`) option. Racer names use `labelLayout.hideOverlap`; the 8 points furthest from the centre get an invisible twin series so their names win overlaps, and below 500 px chart width only those 8 names show. Quadrant names have a background and sit above the points with the highest overlap priority. Below 640 px axis titles switch to `xTitleShort` / `yTitleShort` (set in `quadrantTabs.ts`).
- Heatmap options: series `progressive: 0`, `animation: false`; column names get `hideOverlap`; staggered names rotate by 90 degrees (10 px) when columns would be under `HEATMAP_MIN_STAGGER_COLUMN` (16 px) at the current viewport width (read at build time, not live). The container's minimum column width lives in `AnalysisPanel` (not changed here).
- Follow-up after the browser check:
  - Racer maps: the racer names vanished because the invisible twin series used `itemStyle.opacity: 0` (a label inherits its symbol's opacity) and rich-text labels. Names are now plain per-item labels (colour and text per data item, `show` only at series level), the twin symbols are `color: "transparent"`, and the media query still only switches the series-level `show` off below 500 px.
  - `fitGrid` fallback (nothing fits): the most columns the 96 px minimum card width allows with 0.85 cards, page scrolls, controls sticky (it had picked the biggest glyph, i.e. one column).
  - `withContrast` (`palette.ts`): the lightness loop never started for pure white/black (HSL lightness 1 or 0, so `lightness < 1` was false); it now steps until the contrast is reached or the lightness bound is hit. Fixes Coach (#FFFFFF) and the pale racers on the cream background. Profile card and detail names use `readableOn` (4.5:1) instead of `markOn`.
  - Profiles: one muted caption line under the overview legend and under the detail rose ("x = how much of this racer's VP swings the factor explains · wedge length = rank among racers · numbers = actual values", `PROFILE_CAPTION`). New `FilterScopeBadge.tsx` pill "Filters don't apply" (hover title plus tap `InfoTip`) on the Profiles overview controls, the detail view next to Explained share, and the Fun facts "Mush picks without repeat" title row (`Card` got a `badge` prop). Not on the Ability triggers card.
  - Tightness is now "Spread" in the UI: Racer Maps axis `Spread (← looser · tighter →)` and help text, Global Dynamics chart title and a new note, Tables dynamics column header and help (`columnHelp.ts`). The rename is only in `with_racer_extras` (`analysis/tables.py`); `build_summary_tables` and the DTO field names are unchanged so the notebook parity test is unaffected. Table column "Race Trigs" is labelled "Field triggers / racer" with help "average per racer over everyone in the race".
  - Touch sizes: Profiles sort select and the Global metric switch buttons are at least 36 px tall below `sm`. The 2 px sideways overflow at 390 px came from the `InfoTip` hit area (`before:-inset-2.5`) in the controls row; the Profiles root now has `overflow-x-clip` (keeps the sticky controls working).
- Second follow-up (charts only; the table files were left to the shell agent):
  - Racer maps overlap: every labelled series sets `labelLayout.hideOverlap` (also repeated in the phone media override). The racer labels got `padding: [2, 6]`, which enlarges the box `hideOverlap` tests, so names keep a gap and their outlines no longer touch. Overlap ranking comes from the host symbol size (ECharts keeps the label of the biggest host, ties by draw order): corner names 24, extreme racers' twins 22, all other racers 18. Hidden names show in the hover tooltip.
  - Heatmap options: the top and bottom chrome is now `12 + labels` instead of `24 / 60 + labels`, which removes the empty band above the Environments table.
  - Units: Global Dynamics "Trip Rate" is a share (axis `2.5%`, `4%` via new `axisPercent`; tooltip one decimal). The Choosy dice bars now carry a `%` sign. All other share charts already showed percentages.
  - Wording: Mastermind captions "Mastermind's pick won this often" / "… and this rarely" and hint without "he/his"; Split decisions segments "Forward / Back / For Hog Knight / For others / Stepkids' win rate / Their usual win rate"; donut and pie legends "Other / Eliminated / Race cancelled"; Magical Athlete roll texts and Mush and Collectors captions start with a capital letter; "Stepdad" and "Mush" are named instead of he/him.
- Third follow-up:
  - Root cause of the overlapping racer-map names: `EChartImpl.tsx` registers a tree-shaken `echarts/core`, and the `LabelLayout` feature was not in `echarts.use`, so every series `labelLayout` (including the roses and donuts) was silently ignored. `LabelLayout` from `echarts/features` is now registered. The ranking by host symbol size (corner names 24, extreme twins 22, other racers 18) and the label padding now take effect. Checked the other optional features: nothing uses `UniversalTransition`; `media` queries are part of core; `grid.containLabel` falls back to `outerBounds` without `LegacyGridContainLabel` (a dev-only warning), so it is not registered.
  - Environments heatmap (board grouping, horizontal names): responsive `media` overrides, matched against the chart's own width so they follow a resize. Below 14 px per column the group names rotate 90 degrees on one line (grid margins grow by 60 px, the section row moves out); below 10 px per column the sub-headers (4 5 6 Σ) are dropped and the tooltip carries them. Group names also use `hideOverlap`. At 1440 px the layout is unchanged (about 75 columns, thresholds at 1340 px or less).

## Round 37: responsive leftovers (not yet verified in a browser)

- Racer maps: racer labels get `textMargin: [4, 8]` (`LABEL_GAP`, ECharts 6, vertical / horizontal) on top of `padding: [2, 6]`. `textMargin` grows the rect that `hideOverlap` tests, so names keep a visible gap; the symbol-size ranking (the 8 extreme names win) is unchanged.
- Environments heatmap (rotated group names, board grouping): the extra top and bottom room is no longer a fixed 60 px. The longest group name is measured with `echarts` `format.getTextRect` at its own bold font size and the shared `CHART_FONT` (new `utils/chartFont.ts`, also used by `EChartImpl`); the section heading row moves to group-name offset + text length + 16 px, and the grid margins grow by the same amount.
- Analysis progress bar: always rendered in one fixed 16 px row (bar plus label), `invisible` and transparent when idle, so showing it no longer shifts the page. The label column is a fixed width.
- Progress estimate: filtering and analysis are now two Python calls in the worker (`filter_dashboard` returns the matching race count, `analyze_filtered` runs the analysis; `analyze_dashboard` in `pyodide_bootstrap.py` is replaced). The worker posts `{ type: "filtered", id, raceCount }` between them, `PyodideEngineClient` forwards it to the optional `onFiltered` argument of `EngineClient.runAnalysis`, and `useDashboard` re-estimates `expectedMs` for the new count. The bar reads `expectedMs` from a ref (no restart), never moves backwards, and on completion fills to 100% over 250 ms before the 500 ms fade. No change in `src/magsim` or in the Python DTOs.

## Round 38: Profiles detail: best & worst conditions (frontend only, not yet verified in a browser)

- New card `BestWorstConditions.tsx` next to the stat list on the Racer Profiles detail view (stat list left at its content width, card takes the rest; side by side from `md` and from `xl`, stacked at `lg` where the right column is narrow). The trigger histogram below uses the full width of the right column; the racer card is full width above. From `xl` the detail grid is 5fr / 4fr (was 3fr / 2fr) so the right column has room for both cards.
- Data follows the dashboard filters: `analysis.matchup_matrix` and `analysis.environment_matrix` go AnalysisPanel -> `Profiles` -> `ProfileDetail` as props, plus the theme-adjusted racer `inks` map for opponent names.
- Lines: best and worst board or twist card (one list, `racer_count == null`, board-only or twist rows, no all-boards row, `games_count` >= 200, same TwistyTwirl handling as the Environments heatmap via `visibleEnvironmentRows`) and 3 best and 3 worst opponents (`games_together` >= 100). Ranked only by the adjusted value (`adjusted_relative_shift`, `adjusted_percentage_shift`; both are fractions, shown as whole percents with a real minus). Raw (`relative_shift`, `percentage_shift`) is shown muted beside it. Fewer candidates show what exists; none shows "Not enough races with the current filters".

## Round 39: Second Wind winners & losers and AI comparison (not yet run or verified in a browser)

- Python: `analysis/racer_sets.py` (`BASE_GAME` 36, `SECOND_WIND` 35 simulated racers; Switcharoo is not simulated) and `analysis/expansion_effect.py` (`compute_expansion_effect(results, races)`): one least-squares fit per base-game racer on its error-free races, `final_vp / field_mean ~ 1 + sw_share + board dummies (Whirly, Twisty, Wild Wilds; Mild Mile baseline) + player-count dummies (5, 6)`, where `field_mean` is the mean `final_vp` of all racers on the same board and player count (so boards with fewer VP spaces do not lower everyone). `old_game_strength` is the fit without Second Wind opponents, averaged over Mild Mile and Wild Wilds and the racer's own player mix (1.0 = field average); `opponents_pct`, `boards_pct` (new boards against old boards) and `combined_pct` are % of it; `combined_se_pct` comes from the residual variance and the (X'X) inverse for the combined contrast.
- AI comparison: `run_ai_comparison` got a keyword-only `quiet` flag (no progress bar, no per-sim lines) and `ExperimentResult.vp_delta_se` (standard error of the paired per-game VP difference, `None` below two games). `scripts/ai_compare.py` (`uv run poe ai-compare`, also the last step of `poe batch`) runs every racer with decisions in its own process (`--games` default 2000, `--racers`, `--output` default `results/ai_compare.parquet`). Table builder: `analysis/ai_compare.py` (`ai_compare_rows`).
- Shipping: `prepare_web_assets.py` writes `results/expansion.json` (manifest `expansion`) and, when `ai_compare.parquet` exists in the results dir, `results/ai_compare.json` (manifest `aiCompare`); DTOs `ExpansionEffectDTO` and `AiCompareDTO` in `schemas.py` and `api.ts`. `release_prep.py` copies `ai_compare.parquet` into `docs/results` like `mush_pairs.parquet`.
- Frontend: two cards at the bottom of Fun facts (`StaticFacts.tsx`), diverging bars with the top and bottom 5 and a "Show all (N)" toggle, tooltips with the details; `useStaticTables` fetches the two files via the manifest (hidden for uploads and older builds). `Card` moved to `FactCard.tsx`; `buildDivergingBars` takes an optional `detail` per item for a tooltip. `AnalysisPanel` and `DashboardView` only pass the new `bundled` prop through.

## Round 39 (navigation and charts): inline sub-tabs from xl, SVG renderer for racer-name charts (not yet compiled or verified in a browser)

- Sub-tabs: from `xl` (1280 px, new `utils/useWide.ts`) the active section's pill sits inline right after its tab in the section row, other tabs follow. Below `xl` it stays the full-width scrolling row below. `SubTabs` is rendered once, in one place or the other, so state and `aria-current` stay single. The inline row is the existing `ScrollFade` (edge fades, no wrapping); each active tab or sub-tab scrolls itself into view. Racer Maps (6 sub-tabs) is the widest case and is estimated at about 1180 px of content (not measured), so it may scroll slightly at 1280.
- Renderer: Racer Maps quadrants, Ability Speed and all Global charts (`SizedChart`) use `renderer="svg"`. Heatmaps (Matchups, Triggers, Environments) stay canvas. `EChartImpl` now passes `devicePixelRatio` to `echarts.init` for canvas charts and re-inits them when the ratio changes (`utils/useDevicePixelRatio.ts`, `matchMedia('(resolution: Ndppx)')`).

## Round 40: Cheatah left out of the AI comparison (not yet run)

- The Cheatah guesser change (guess "always 6" against the baseline agent) is reverted; `racers/cheatah.py` is back to sampling the guess from the equilibrium mix.
- `scripts/ai_compare.py` skips Cheatah (`EXCLUDED_RACERS`): its result depends on the guesser's model of the pick, so a fixed "always 6" baseline is not comparable without teaching the guesser to adapt. Passing `--racers Cheatah` prints a message and skips it (exit with an error only if no racers remain). `magsim compare ai Cheatah` is unchanged.
- The "Impact of decision algorithm" tooltip and the README note say Cheatah is left out. Regenerate `results/ai_compare.parquet` to drop its row.

## Round 41: default analysis precomputed at build time (not yet run or verified in a browser)

- Python: `magsim.web.default_filter(meta)` (mirrors the TS `defaultFilter`) and `precompute_default(dataset)` return a `PrecomputedDashboardDTO` (`meta`, `filter`, `analysis`; also in `api.ts`). `prepare_web_assets.py` runs the browser path (`load_ipc` on the written IPC files, default filter, `analyze`) and writes `results/default_analysis.json` (manifest `defaultAnalysis`, optional in `RuntimeManifest`). Test: `tests/test_default_analysis_precompute.py` (compares with the browser path within 1e-9; tied rows may be ordered differently between runs).
- Frontend: `App` fetches the manifest and the JSON on the main thread while the worker boots (`features/dashboard/precomputed.ts`, accepted only if its filter equals `defaultFilter(meta)`). If it arrives first, the shell renders at once with its `meta` and `analysis` as the dashboard seed and `engineReady=false`; the worker runs no default analysis. When the worker is ready, `App` keeps the same `meta` object (useDashboard compares by identity) unless race or result counts differ, in which case the worker meta wins and the analysis is recomputed. Missing, invalid or late JSON: the old flow (boot screen, worker analysis, simulated bar).
- Until ready: Run Analysis reads "Starting engine…" and is disabled (filters stay editable), Upload Dataset (header and menu) is disabled, Simulator and Raw Data show a placeholder with the boot percentage (`EnginePlaceholder`). Raw Data always queries with `use_filtered: false`, so the worker needs no filter applied beforehand.
- Not yet checked: the page in a browser, and that the extra ~1 MB (gzip) JSON download does not delay Pyodide's own fetches noticeably.

## Round 42: board-balanced statistics (not yet run or verified in a browser)

- Problem: the main batch oversamples Twisty Twirl, so every statistic that pools races across boards was biased towards it (racer average VP moved by a median 3.5%, up to 15.7%; 13 racers changed rank by 5 or more when boards were weighted equally). `configs/twisty_oversampled.toml` now oversamples it 2:1 (300,000 races).
- Rule (`magsim.analysis.filters.balance_boards(races, results)`, pure Polars): after the dashboard filter, every board present is cut to the race count of the smallest present board; each board keeps its races with the smallest `config_hash` (unique SHA-256 strings, so the same on every run and in Pyodide). Racer results follow their races. One board present, or boards already equal: nothing is dropped and the inputs come back unchanged.
- `analyze` balances once and passes the unbalanced tables as `per_cell` to `run_full_analysis` (new keyword; without it the function behaves as before, so `tests/test_notebook_parity.py` is untouched). Balanced: racer stats, abilities, `distributions_global`, the all-races rows of `value_distributions`, matchups, trigger induction, summary tables (racer extras and profiles columns), racer-specific and fun facts, racer distributions, and the all-boards rows of the environment matrix (per player count and grand total). Every filtered race: `global_dynamics`, `distributions_faceted`, the per-board and per-twist-card rows of `value_distributions`, `twist_combo_stats`, and the environment cells per board x player count, per twist card and per board / card total. Those cells use all their races but are measured against each racer's BALANCED average (`baseline_results` in `compute_environment_matrix`, `compute_twist_environment_matrix`, `compute_environment_totals`), otherwise the Twisty-dominated global average would skew every shift. The best and worst board / racer-x-board / racer-x-card extremes in Fun facts use these cells.
- DTO: `DashboardAnalysisDTO.unbalanced_race_count` (races the filter selected) next to `filtered_race_count`, which now counts the balanced races behind the pooled statistics (`filtered_result_count` follows it). The UI can show "N races analyzed (boards balanced from M)" when they differ. Raw Data keeps the full, unbalanced tables.
- `scripts/prepare_web_assets.py`: `profiles.json` is computed on balanced data; `expansion.json` stays on the full data (its regression models the boards explicitly); the precomputed default analysis goes through `analyze`.
- Costs: a balanced run prepares the data twice (cells, then pooled; the cell tables are freed in between), so expect up to roughly twice the analysis time of a single pass on an unbalanced filter. Tests: `tests/test_board_balancing.py`.
