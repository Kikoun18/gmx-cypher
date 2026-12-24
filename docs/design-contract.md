# gmx-cypher — design contract

**Approved 2026-10-19** (batch 3, decisions T157–T169); **amended 2026-11-05** (batch 4: the words, T201 and T202; the mock-up's look, T218); **amended 2026-12-09** (batch 6: the umbrella windows' words, qq's failed jobs, a status's own word, T241, T246, T255); **amended 2026-12-10** (batch 6, R4–R6: a window's state, its centre and its histogram's peak, T263, T265, T268); **amended 2026-12-11** (batch 7a: the overview, the check, built here and found, T289, T296, T297). This is the one page later decisions point to. The machine-checkable parts live in `src/core/contract.ts`; where a table here and the module disagree, the module is right and this page is out of date.

Morpheus is the brief; the Matrix is the neighbour. Where gmx-cypher and the Matrix show the same thing (a chart, an export, a key, a word), gmx-cypher matches the Matrix unless this page says otherwise.

## 1. Words

| Term | Means only | Never used for |
|---|---|---|
| **job** | one gmx analysis gmx-cypher runs; on the cluster tab, a **qq job** is qq's own | a replicate; what a job produced; a build's step |
| **record** | a job's `.run.json` | a job; a vault cell; a system's `build.json` (*build record*) |
| **run** | the Matrix's replicate slot (a, b, …). As a verb, *run* still starts a job | a job (*run again* → *open in set-up*,); a build; a repeat |
| **run input** | the `.tpr` (GROMACS's own term; always with *input*) | a run |
| **result** | what a job produced (an RDF, a profile, …), and its page | a job (*each job* → *each result*) |
| **analysis** | the Matrix's type of a curve set (RDF, PMF, …); and the tab that holds set-up and results (T201) | a step (*analysis* step → *command* step) |
| **command** | a gmx tool gmx-cypher runs (`gmx rdf`, `gmx solvate`), with its options | a result; a python script (*what it runs*); a qq line (*submit line*) |
| **first shell** / **maximum** | the two peak rules, always named; a first shell sought between two distances names them: *first shell (0–0.5 nm)* | "peak" alone; a first shell without its rule | — ("peak" never stands alone) |
| **coordination number** | gmx rdf's n(r) (`-cn`) at the r set on the interaction matrix, always with that r | a number of H-bonds; the whole curve n(r), which is the *cumulative number* | — |
| **interaction matrix** | the RDFs compared as references (rows) by selections (columns), at the top of compare; a cell shows g(r)'s *maximum* or *first shell*, or the *coordination number*; an open cell is outlined in coral, as a selection | the overview's table of systems; an RDF's index groups; the Matrix |
| **fingerprint** | the interaction matrix's rows of one trajectory; several stand *all in one* matrix, *side by side*, or as the *difference* of two | one RDF; a structure's H-bond pairs | — |
| **H-bond occupancy** | the share of frames with at least one H-bond between a cell's two groups | the number of H-bonds; an occupancy per donor–acceptor pair |
| **compare** | the view of several results side by side, `#compare` | — ((de)Cypher stays the name of the HTML export,) |
| **send** → **sent** | copy a result into the vault's inbox | — |
| **set** (of a PMF) | what *send to vault* sends of an AWH, multiwalker or umbrella result: its PMF, error, histograms, mdp files and windows or walkers, in one folder with a `set.json` (8a R3, the Matrix's own format). Several go by *send PMFs…*, the newest of each method, one set each (8a R4) | a recipe; a group's atoms; a build's systems |
| **archive** → **archived** | move a finished job's log aside; never delete | delete, hide |
| **on disk** | records found in a folder | the vault |
| **recipe** | a saved analysis: its groups, command and options | a build plan |
| **system** | one method × saccharide × sequence, and its folder `solutions/{method}/{saccharide}/{sequence}/` | a job; a project row |
| **build** → **built** | making systems (verb and noun) | a run; a job |
| **stage** | one of the notebook's processes: solution builder · minimisation · nvt · npt · awh · pull · multiwalker · umbrella | a step |
| **step** | one tile's work in a build (pdb2gmx, add water, …) | a stage; a job |
| **build plan** | a saved stack of tiles, with the science values | a recipe |
| **build record** | a system's `build.json`: every step with what it read, every file it wrote or replaced | a record |
| **repeat** | a method again with `r`, `r1`, … in a new folder tree | a run (*repeated runs* → *repeats*) |
| **qq script** | the script a heavy stage gets for the cluster; its **submit line** | a job script |
| **window** | one umbrella window: a centre (nm) and a force constant k, with a number of its own that never changes, in `9.us/<n>`; listed by centre | a time span (*from … to … ps*); a walker |
| **rerun** (a window) | its folder moved to `9.us/replaced/`, the results in it left where they are (T409), and the window prepared anew, for one of four reasons: *as it was*, *from another start frame*, *with another k or centre*, *after I changed the mdp template* (T365) | *run again*; *retry* and *rebuild* (a failed system or walker); *repeat* |
| **replaced** | what was there before: a window's folder in `9.us/replaced/<n>_<stamp>/`, a stage's in the system's `replaced/<stage>_<stamp>/`; yours to delete (T364) | deleted; *failed* (one that couldn't be prepared) |
| **take out** · **put back** (a window) | its folder moved to `9.us/removed/`, and the system's own plan without it; and undone (8b R4) | *delete*, *remove* |
| **left out of WHAM** (a window) | its files stay; set-up's WHAM names it, unticked, until you put it back there | *taken out* |
| **older** (an umbrella PMF) | its windows are no longer those its WHAM job read; each difference is named, with its date where one is known (8b R5) | *outdated*, *stale* |
| **started anew** (a window) | added or rerun on the page, so its first part is equilibration (T362) | *restarted* |
| **sampled** (an overlap) | of two windows' histograms in the newest WHAM result; *half sampled*: one's histogram against the other's predicted curve (T371) | *predicted* |
| **predicted overlap** | the shared area of two neighbouring windows' Gaussians, from k and kT alone, always with *predicted* | the overlap of sampled histograms (WHAM's, *overlap* with its source named) |
| **go on** | continue a system from what the cluster left, on a press, preparing what its build plan has after the pull | resume (a failed system); rebuild |
| **a window's state** | *done* (its `9.us.gro`), *running*, *queued*, *failed*, *prepared* (its `9.us.tpr`), *missing*, read as T263 and T268 say; in set-up's WHAM *not finished* is one without its `9.us.gro` (T395) | qq's letters, which the cluster tab shows as qq's own words |
| **centre** | a window's pull reference in nm: the plan's, or its run input's (pull-coord 0's `init`) where WHAM read it | where its histogram is highest |
| **histogram's peak** | in WHAM's result, where a window's histogram is highest, always with *histogram's* in prose | a peak rule (*first shell*, *maximum*); a centre |
| **overview** | SymBuilder's table of systems at `#symbuilder/overview`: every system under the base folder's `solutions/`, or under another root by a path template, with its stages, cluster jobs, PMFs and what is missing | a build's *summary*; *compare*; the *preview* of systems to build |
| **AWH** · **multiwalker AWH** · **umbrella** | the three ways a free energy is computed, by one name each on every page, in titles, legends and exports (T284, T327) | *awh*, *wham* or *walkers* for a PMF; *WHAM* is the command and its result |
| **range** (of a PMF) | the points its minimum, area and zero are taken from, always written beside them | the axis; a trajectory's time span |
| **correction** (of a PMF) | *none*, *+2kT ln r*, *+kT ln r* or *your formula*: what is done to its y for display and export, always named with its temperature, *none* too; the files stay as gmx wrote them (T279, T280, T330, T335) | *entropy*, *normalised*; the zero |
| **zero** (of a PMF) | what its y is counted from, always named: *as written*, *minimum at 0*, *tail at 0* (the last tenth of its points in the range) or *equal at a line* (T321); with a formula, *the zero it gives* (T330) | *offset*, *baseline*; the correction |
| **∫ from a to b** (of a PMF) | the trapezoids between two vertical lines on compare's one graph, above and below zero alike, named with a and b; *integral from a to b* in SVG, PDF and PNG (T282, T333) | *area*; a binding constant |
| **area** (of a PMF) | the area below zero over its range, as the Matrix's `wellArea` | an integral between two lines |
| **built here** / **found** | a system whose `build.json` is gmx-cypher's / one built elsewhere, shown in the overview and never claimed | *imported*, *foreign* |
| **as the plan** / **differs** / **not known** | a system built here against the build plan open now: every value and input file the same / at least one other / its record doesn't say what its steps read | *up to date*, *modified*, *outdated*; an analysis (*out of date*) |
| **what would change** | the panel with each difference and, stage by stage, what would run again; it writes and starts nothing until you press for *change it* | *preview* (of a build), *diff* (of two results) |
| **still to do** / **not finished** (a stage of a system) | none of its steps is done / one of them failed or was stopped, so *continue* goes on with it (T444) | *missing* (a file), *incomplete*; a window's own state |
| **variant** (of a method or a system): *original*, *fast water*, *hmr*, *hmr + fast water* | its hydrogen masses, as they are or repartitioned, and its water, TIP3P or TIP3PF; nothing else differs (8d R1, T455). In *build* the four stand side by side, and a tick makes one a method (R2b) | *template*, *type*, *mode*; a method's name |
| **one file for all four** (of a stage's mdp file) | every variant reads it; a variant with another one has *its own* (`original: pull_2fs.mdp`) (8d R2a) | *common*, *default*, *override* |
| **also different** (of systems of one saccharide and sequence) | what sets one apart from the first built here of them besides its variant; *nothing else differs*, once every one built here was compared (8d R4) | *differs* (against the build plan open now); *changed* |
| **by its name** / **variant not known** (of a system found) | what its method's name says of its variant, never what it has / the name says none (8d R4) | *original*, for a name that says nothing |
| **made for 2 fs** (of an mdp) | gmx-cypher's own text in the system's folder, from a file in `inputs/` with a longer time step: the same length and spacing in ps, every changed or added line listed (8d R3) | *converted*, *scaled*, *halved*; a file of yours |
| **stops** (the build) | the word before why nothing can be built yet: a name against its variant, a time step over 2 fs without hydrogen masses | *flagged*, *blocked*; *check* (it builds, and you decide) |
| **build it beside** / **change it here** | a new system with the change, under a name of its own / the change in the system's own folder, on the second press: what it replaces is set aside first (8c R3) | *overwrite*, *update*, *repeat* (the same again) |
| **build it again exactly** | the system's next repeat, by its own record's plan and windows, on the same files; said before the press where it can't be the same (8c R4) | *repeat* as a verb, *clone*, *reproduce the trajectory* |
| **out of date** | a result with an input that is another file than the one it read, or a PMF older than its windows or walkers (T433); in the list, on its page and in the filter | *stale*, *old*, *invalid*; a system (*differs*) |
| **touched since** / **input gone** / **not checked** | an input with the size it had and another time, and no SHA-256 to compare / one no longer at its path / one that can't be looked at; on the result's page and in the filter, not in the list (T434) | *out of date* |
| **rerun N in a batch** | the results listed or ticked, each by its own record on its inputs as they are now, on the second press; the old results stay (T436) | *update*, *refresh*, *again…* (a stage) |
| **how it was built** | a readable text from a system's record alone, saved by the browser; not a script (T404) | *log*, *report* |
| **again…** (a stage) | that stage and what comes of it done again, without a change (8c R3) | *rerun* (a window, an analysis), *resume*, *rebuild* |
| **set aside** | moved to a `replaced/` folder in the system's folder and kept, but for the results in it, which stay where they are (T409) | *deleted*, *archived* |
| **check** (overview) | *check N systems*: each stage's run input read by `gmx dump -s` (its temperature, pull coordinate and planned length) and how far its trajectory got, from the end of its `.log`; its report written once to `<base>/logs/check_<YYYYMMDD_HHMM>.log`. Its own findings carry the word *check*, and a system with none says *checked: nothing found* | a stage in a build plan (T272) |

## 2. Colour roles

| Role | Token | Light | Dark | Used for | Never used for |
|---|---|---|---|---|---|
| UI state | `state` (role layer) = coral; `ring` = coral-strong (T218) | `#ff5429` · ring `#b12b01` | `#ff5429` · ring `#ff7453` | the selected toggle, the primary action and the selected item's bar (coral fill); the focus ring and the active tab's underline (coral-strong) | the reference |
| Error | `destructive` (role layer) | `#7a1030` | `#fd2a6d` | errors, *failed* (a step, a system, a qq job: qq's `X`, an umbrella window), armed destructive actions; on charts, **insufficient sampling only** (T278) | anything else |
| Group | the eight tones, `<tone>-strong` for lines and text | coral `#b12b01` … stone `#5c5550` | coral `#ff7453` … stone `#b0a79f` | a group, from the picker → record → result → compare → export; in SymBuilder, a tile's category (T218) | — |
| Reference | ink, as an **outline** (chip border, card border, 3D ring) | `#201e1d` | `#f0eeec` | the reference everywhere | — |
| Source | a numbered badge and a dash; hue only with *colour by result* | ink badge | ink badge | the sources in compare | — |
| Ordered series | `ramp-0…3` (role layer), interpolated in OKLCH | `#a5700d #a83903 #891151 #3f1a69` | `#a57710 #e97c48 #fd9cba #e3d6fe` | AWH frames (time), WHAM windows (ξ), RMSF on atoms, the interaction matrix's cells (from 0; its lightest eighth left out, so a number on it reads at 4.5:1) | categories |
| Difference | `sky-strong` below 0, `coral-strong` above, each mixed with the card by its size, up to 55 %, so a number on it reads at 4.5:1; the sign is written in the cell too; a cell only one side has is `secondary` | `#1a5fb4` · `#b12b01` | `#6aa9ff` · `#ff7453` | one fingerprint less another (R6c, T346) | a value from 0 up, which is the ordered series |
| Neutral | `atom-*`, `bond`, `edge` (from the kit's `NEUTRAL`) | kit values | kit values | atoms and bonds outside every group | — |
| Status | a dot and its word in the level's tone: mint ok, sky note, butter check, `destructive` error (T218) | — | — | the four status levels | — |

- **UI state vs reference.** UI state is coral (T218, your choice of the SymBuilder mock-up's look, replacing T159's ink); the reference keeps ink to itself, as an **outline** (chip, card border, ring). Nothing else is outlined in ink.
- **Where deviations live:** `src/roles.json`, a small layer over a verbatim copy of Morpheus's `tokens.json`, generated into CSS by `scripts/tokens.ts`.
- **Stored tones stay** in records; the reference's stored tone is simply not drawn.
- **Two curves never differ by hue alone.** With more than eight groups a tone never repeats with the same dash; the dashes are the Matrix's 10, by name.
- Contrast: text ≥ 4.5:1; curves, atoms and focus rings ≥ 3:1, in both themes and in the print export.

## 2a. Type

- **mononoki** for all text, numbers and controls (400 and 700).
- **Archivo 800** for the app's name, page titles and card titles, as the Matrix (T160). Nowhere else: not for labels, numbers, buttons or chart text.
- Labels may be upper-case letter-spaced; **data names and units keep their case** ("r (nm)", "water_O", "kJ/mol", "σ", "k").

## 2b. Charts

Every chart is drawn by `kit.chart` (`src/core/kit.ts`), on the page and in the HTML export. Its ticks, what tells its curves apart and where a marked stretch's word stands are the Matrix's functions (`src/core/shared.ts`, T504), as are the arithmetic of a PMF, the overlaps and the filling of a title: what the Matrix has is imported, never written again (`test/core.test.ts`).

- **Ticks:** about one per 45 px along x and per 28 px along y, in steps of 1, 2, 2.5 or 5 × 10ⁿ (the Matrix's `axisOf`), or in the step settings → charts gives the axis's unit (T275, T308). Labels never meet. Whole numbers take whole steps.
- **Grid:** a line in `border` at each tick, and a light one (40 % of it) halfway between.
- **Names:** the title over the plot at its left edge, the x name centred under its axis, the y name centred beside its axis and turned to read upwards: mononoki, body size (13 px), foreground (T276). A peak label never sits on the title.
- **Title:** from settings → export's template, `{analysis} – {column}/{sequence}` by default, a free energy with its method: "PMF – AWH – o111/MMMMMMMM" (T273, T302, T309). An empty field takes the separators before it with it; a word typed there stays (T501). Several results: what they share (T303).
- **Poor sampling:** a stretch hatched in `destructive`, its word at the top of the plot: a low overlap over the middle half between its two windows, a run of bins with "no samples", or one "under 0.5 % of the mean". What lies beyond the first and last window is a quiet grey, "beyond the windows". The readout says them too, so colour is never alone. The thresholds are in settings → charts (T278, T300, T301, T303, T315). The predicted overlap of a plan's windows is drawn and marked the same way, always with *predicted* (T316).
- **A PMF's numbers** (minimum, area, zero) never stand without their range, temperature and correction. An umbrella PMF counts from 0.25 nm to the last window's centre, or as settings → charts says; one setting for every place (T320, T326). The card and the summary start with one rule: +2kT ln r for a distance in space, none for any other pull, and why (T325, T331). Compare and the result pages start with none and suggest one (T279, T332). On one graph of several, one line says the correction, the zero and the points, under the graph, in SVG, PDF and PNG, in the CSV's `#` lines and on the HTML page; the sentence is never cut: where it doesn't fit under a figure's title, it stands below the figure over its whole width, never in the legend, and a figure lists each PMF's range there (T332, T335); a point without a number is left out and counted, never drawn at 0 (T336); a difference also names its reference, its points and its range (T321, T328).
- **Charts one above the other** of one x (WHAM's profile and histograms) share the x range, the left edge and the pointer (T278).
- **Legend:** for more than one curve only; each named by the fewest fields that tell them apart, the system and how it was computed always where they differ (`legendNames`: T274, T310, T317). An error band is never in it.
- **Exports:** the HTML export draws the same chart. SVG, PDF and PNG are the Matrix's figures of it: the title, its shared ranges, the error band and the marked stretches with their words (T277, T508); ticks and light lines by the same rule for the figure's own size, or the step set in settings → charts (T511). One curve has no legend; its name, and what a band is, stand under the title. A WHAM profile's figure has the histograms under it on one x axis (T509). No export draws together what the page refuses to.

## 3. Gestures and keys

| Surface | Gesture | Action |
|---|---|---|
| structures | click | this atom; in the picker, in or out of the group being picked |
| structures | Shift-click | the whole residue |
| structures | Alt-click (⌥) | this atom name in every residue of that name |
| structures | drag · right-drag or Space-drag · scroll | rotate · pan · zoom |
| structures | C held + click | centre on the atom's group |
| charts | hover | the readout, highest values first, on every chart |
| charts | click · ⌘/Ctrl-click · ⌘/Ctrl-Shift-click | mark the nearest point · vertical line · horizontal line (as the Matrix) |
| charts | ← → · ↑ ↓ · Enter | step along a curve · next curve · mark (as the Matrix) |
| legends and chips | click · ⌘/Ctrl-click · hover | this one alone (again: all) · show or hide this one · highlight it, dim the rest |
| lists | click · ⌘/Ctrl-click · Shift-click | one · add or remove · a range |

| Key | Action | Where | Rebindable |
|---|---|---|---|
| D | compare the selected results | anywhere | yes |
| E | export the focused chart, in the default format | anywhere | yes |
| ? | the shortcut sheet | anywhere | yes |
| F · R | fit · reset | structures | yes |
| B | the box | structures | yes |
| C (held) | click centres on a group | structures | yes |
| H | hydrogens | structures | yes |
| L | labels | compare | yes |
| [ · ] | the one graph led by the previous · next result | compare | yes |
| Esc | back / close | everywhere | no |
| Enter · Space (held) · arrows, Home, End | submit a field, mark a point · pan · step along a chart | fields, charts · structures · charts | no |

The registry is `KEYS` (and `FIXED_KEYS`) in `contract.ts`; `lib/shortcuts.ts` reads it, rebinds it in settings → keyboard, explains clashes in words, and is the only file that writes a key; `?` opens the list made from it.

- Keys are ignored while typing. ⌘ on macOS where other platforms use Ctrl, shown with `Kbd` everywhere.
- Differences from the Matrix, on purpose: C (held) centres here, where the Matrix's C is compare; D is compare here.
- **Structure styles:** ball & stick · sticks · spheres · lines · cartoon, the same names in every 3D view's *display* menu (`STYLES` in `contract.ts`). A style a renderer can't draw is shown disabled, with the reason: compare draws no lines and no cartoon.

## 4. Status levels

| Level | Dot | Word | Token | Used when | Examples |
|---|---|---|---|---|---|
| ok | mint | ok / done | `mint-strong` | a check passed | "the inputs agree · ≈51 frames"; "gmx counts the same" |
| info | sky | note | `sky-strong` | worth knowing; nothing to do | "68 of 3242 atoms lie outside the box, as recorded"; "the first 400 records only" |
| warning | butter | check | `butter-strong` | a result may mislead; look before trusting it | "no atom groups: no record of the job that wrote this file"; "interrupted" |
| error | red | error / failed | `destructive` | nothing ran or nothing can be read; says how to fix it | "no working gmx: set its path in settings → gmx" |

A status may name its finding in a word of its own in place of the level's (*missing*, *not run*, *failed*; *low*, red, for an overlap below the threshold in settings → charts, measured or predicted: T303); its dot and tone stay the level's.

Dot, word, then the text, all in the level's tone (each `-strong` tone is at least 4.5:1 on every ground, tested); an optional *why?* opens the long explanation (HoverCard on hover and focus, or a Dialog). Announced with `aria-live="polite"`. Colour is never the only signal.

## 5. The order of a result page

0. **Before all, when there is one:** what became of its inputs, and its rerun with *compare old and new* (8c R5).
1. **Action bar:** compare (primary) · send · open in set-up · export ▾.
2. **Charts** with their stat cards (first shell and maximum, both named).
3. **The settings line and the groups** (reference outlined in ink).
4. **Provenance, collapsed:** files, command, log. Paths relative to the allowed folder, with a button that copies the full path.

A compare card follows the same order (`RESULT_ORDER` in `contract.ts`). The action bar's *export* takes every chart of the page, as settings → export lays them out; each chart's own menu, in its header, exports that chart. Chart options (marks, colour by) sit in the chart's header; structure options in the 3D view's *display* menu.

## 6. Writing

1. Name things by what you understand, not by how the code is built.
2. An action keeps its name through the flow: *send* → "sent", *archive* → "archived".
3. Errors say what happened and how to fix it; never vague, never sorry.
4. An empty screen invites the next action.
5. Nothing on the page names a ticket, a question or a decision.

## 7. Enforcement

| Rule | Checked by |
|---|---|
| No ticket, question or decision numbers in the UI (§1, §6.5) | `contract.test.ts`: TypeScript scanner over UI strings (R3a) |
| Phrases never shown ("each job", "peak" alone, "run again") | the same scanner, reading the list from `contract.ts` (R3b) |
| Every role has a token; no UI-state token is a data tone; `destructive` apart from every tone, `ring` and `primary` | `tokens.test.ts`, `contrast.test.ts` (R4a) |
| No hex outside `tokens.json` and the role layer | source scan (R4b) |
| `destructive` classes only in the status component and destructive buttons; on charts, only in the kit's marks for poor sampling | source scan (R4a) |
| Poor stretches: where, their words, never overlapping, ≥ 3:1 in both themes; the same in the HTML export and in SVG, PDF and PNG (§2b) | `wham.test.ts`, `core-chart.test.ts`, `export.test.ts`, `e2e/export-html.spec.ts` (7b R4a) |
| The predicted curves share the area the table says; the card small and open, with its low pairs | `build-windows.test.ts`, `symbuilder-views.test.ts`, `e2e/symbuilder.spec.ts` (7b R4b) |
| WHAM's two charts share x, left edge and pointer (§2b) | `e2e/umbrella.spec.ts` (7b R4a) |
| The reference drawn in ink | Playwright, computed style (R4a) |
| Ticks: their steps, whole numbers, labels that never meet, a refused step (§2b) | `core-chart.test.ts` (R3a) |
| Titles, axis names and legend names (§2b), and the same in the HTML export opened from disk | `display-name.test.ts`, `core-chart.test.ts`, `e2e/export-html.spec.ts` (R3b) |
| A figure draws what the page does: light lines, shared x, error band and marked stretches; no legend for one curve; WHAM's profile over its histograms; its ticks suit its size (§2b) | `export.test.ts`, `e2e/export-html.spec.ts`, `e2e/free-energy.spec.ts` (R3c, 8a R2) |
| One copy of tones, dashes, ticks, ranges, structure parsing | `core.test.ts`, TypeScript scanner (R5a, R5b) |
| No two curves identical, 1 to 14 curves | `core.test.ts` (R5) |
| Ramps monotonic and ≥ 3:1, n = 2…50, both themes | `core.test.ts` (R7a) |
| Every key handler reads the registry; no `e.key === '…'` literals elsewhere | source scan (R8b) |
| The sheet lists every registered action | component test (R8b) |
| Every status level has a dot and a word in its tone; no ✓/✗/⚠ captions in views | `contract.test.ts`, source scan (R9c) |
| The result page order | component test per result kind (R9b) |
| Writing rules 1–4 | reviewed by hand |
