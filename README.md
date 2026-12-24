# gmx-cypher

A local tool that runs GROMACS analyses on your trajectories and energy files: `gmx rdf`, `distance`, `hbond`, `rms`,
`rmsf`, `gyrate`, `mindist`, `density`, `order`, `energy`, `awh` and `wham`. You pick atom groups in 3D or by rule, see
the exact command before it runs, get every output with its record, compare results of any command side by side or on
one graph, export any chart, and hand results to **the Matrix** through its vault, where they land in the right row,
column and run. A *cluster* tab shows your cluster jobs (`qq jobs` with `gmx-eta -a`), and **SymBuilder** plans the
systems you simulate (peptide + saccharide in water and salt) step by step, as your solution-builder notebook builds
them, and builds them here, one system at a time, up to the qq scripts of the stages that run on the cluster.

It runs on your machine (or the machine that has the trajectories), serves its page on 127.0.0.1 only, and never
deletes or overwrites a file.

How it looks and behaves (words, colours, keys, the order of a result page) is fixed in the design contract:
[`docs/design-contract.md`](docs/design-contract.md), enforced by tests from `src/core/contract.ts`.

## Start

You need Node.js 22.18 or newer, and GROMACS (`gmx_mpi` or `gmx`).

gmx-cypher is checked out inside [the-matrix](https://github.com/Kikoun18/the-matrix), as its `cypher/` folder, beside
the Matrix (`matrix/`), whose own code it reads vaults with; see *The Matrix* below.

```sh
git clone --recurse-submodules https://github.com/Kikoun18/the-matrix
cd the-matrix/cypher
npm install
npm start                       # builds the page, then starts the server
```

In a clone of the-matrix you already have, `git submodule update --init` fetches `cypher/` (do it once, and again after
a pull that moves it).

It prints an address with a one-time token. Open it in Chrome:

```
gmx-cypher 0.1.0 is running. Open:

  http://127.0.0.1:8765/?token=…

gmx: /software/gromacs/2025.4/bin/gmx_mpi · 2025.4
```

The token goes into a cookie and leaves the address bar; a new start prints a new token.

**Finding `gmx`.** gmx-cypher uses the `gmx` set in *settings*, or else the first of `gmx_mpi` and `gmx` on your `PATH`
that answers `--version`. If GROMACS comes from a module, load it first, in the shell you start gmx-cypher from, so it
inherits the paths and libraries (`module add gromacs/2025.4-cuda`, then `npm start`).

**Options.** `--port 8765` (another port), `--gmx <name or path>` (saved in settings), `--allow <folder>` (a folder the
file browser may show; repeat it for several), `--dev` (development mode with hot reload). `GMX_CYPHER_HOME` moves the
state folder (default `~/.gmx-cypher`).

**On another machine** (a workstation that has the trajectories): start it there and open it through an SSH tunnel; it
says so when it starts: `ssh -L 8765:127.0.0.1:8765 workstation`, then the same address here.

**Closing the terminal.** When the terminal or SSH session closes (SIGHUP), gmx-cypher keeps running, so its jobs
finish and get their records; it logs `SIGHUP: the terminal closed; gmx-cypher keeps running (pid N). Stop it with:
kill N`. Its page stays where it was. To stop it: Ctrl-C in its terminal, or `kill <pid>`; that cancels its running
jobs first. To start it detached from the outset, `nohup npm start > gmx-cypher.log 2>&1 &` (or inside `tmux`).

## Tabs

Four tabs, each at an address of its own, each opening where you left it:

- **home** (`#home`, and an address it doesn't know): what gmx-cypher knows now: gmx, jobs running and done, the
  cluster's last read, the connected project and its cells with no runs, each linking to its tab.
- **symbuilder** (`#symbuilder/build`, `systems`, `files`, `progress`, `summary`, `overview`): see *SymBuilder* below.
- **analysis**: *set-up* (`#setup/inputs`, …) and *results* (`#results`, `#result/<id>`, `#compare/…`), as before;
  every older address still opens what it opened.
- **cluster** (`#cluster`, `#cluster/scripts`): see *The cluster view*.

## SymBuilder

SymBuilder plans a build: every system (method × saccharide × sequence, with repeats) and every step each runs, from
the PyMOL peptide to the walkers, as your notebook runs them, and, if you turn the stage on, the umbrella windows; you
see each command before anything runs. *build N systems* then builds them in the base folder, one at a time:
minimisation, nvt and npt run here, and awh, the pull, the walkers and each umbrella window are prepared and get their
qq script and `qq submit` line (nothing is submitted for you unless you turn on *submit them for me*).

- **build**: at the top **the four variants of the plan** side by side, *original*, *fast water*, *hmr* and *hmr + fast
  water*: the folder, the masses, the water, the longest time step, and whether your mdp files are ready for it. Tick the
  ones to build: each becomes a method in *systems* (`original+6`, `fast+6`, `hmr+6`, `hmr+fast+6`; the end of the names is
  typed once for all four), for the saccharides and sequences ticked there. One plan holds all four, so a change to the
  box, the salt, the distances or the windows is made in all of them. A saved plan keeps the ticks; one saved before
  leaves your methods alone. Below them the build plan as tiles in stages (solution builder, minimisation, nvt, npt, awh, pull, multiwalker,
  umbrella), each stage checkable, tiles dragged (or moved with ↑ ↓) within a stage and from the palette. The selected
  tile shows its exact command for the first system, the answers it types (pdb2gmx's `1 8 0 0`, per sequence if they
  differ), and the files it reads and writes. The umbrella tile edits the windows (see *Umbrella windows* below) and
  shows window 1's steps, which every window runs in its own folder. A build plan is saved by name (`~/.gmx-cypher/builds/<name>.json`, never overwritten unless
  you say *replace*), opened, exported and imported as JSON.
- **systems**: the methods, saccharides and sequences (each name checked: it becomes a folder and an argument). A
  method has a **variant** beside its name: its hydrogen masses (as they are, or repartitioned by gromologist: `hmr`)
  and its water (TIP3P or TIP3PF: `fast`), so *original*, *fast water*, *hmr* or *hmr + fast water*. A new name starts
  with what it says, and you can change it; `build.json` keeps it. A name that says `hmr` or `fast` without having it
  stops the build until you change one of them; a name that doesn't say what its variant has is only noted. Then repeats
  (`hmr+fast+6r`, `r1`, …), what to do with a folder that exists, **the grid**, and the preview: every system, its check (files
  missing, a stage order that can't work), and, with a connected project, **where its PMF would land** in it. *From
  the project* takes the project's row groups, column labels and sequences; *build what the project lacks* only the
  cells with no runs. The PMF is the multiwalker one: the walkers share one bias, so `gmx awh` on walker 1's energy
  file gives it, run in `9.multiwalker/1` (7.awh is prepared, not run). Where it would land is worked out with the
  Matrix's own `planBatch` for that folder, named by the project's name pattern: another row, column or run, a new row
  because the project's row is named apart from its sequence, a folder pattern that reads the folder as something
  else, are said in words before anything is built. With the umbrella stage on, the windows' table is under the
  preview, with the checks below. **The grid** (one per saccharide: methods down, sequences across) says which
  systems are built: a box per cell, per row and per column (a minus when only some of its cells are ticked), and a
  count with the repeats. **all four variants of these systems** makes the four variants methods (`original+6`,
  `fast+6`, `hmr+6`, `hmr+fast+6`; the end is typed in *build*) and ticks every system ticked in one method in all
  four. Other methods and their ticks stay. The first lists tick every combination; after that a name added adds its cells unticked and
  keeps the other ticks, and a cell whose name was taken out is dropped, in words. Every cell ticked saves no `only`
  in the plan, so such a plan is the same file as before.
- **files**: what a build reads from the **base folder** (*settings → SymBuilder*; it must be inside an allowed
  folder): each saccharide's `.gro` and `-ADD.itp`, the force field and its includes, each *found* or *missing*, and
  **the mdp file of each stage by variant**: its time step and length, one cell across when all four variants read the
  same file. Press one to read it and to choose another file for one variant. Without hydrogen masses a time step is 2
  fs at most, and your `pull.mdp`, `hmr_multi.mdp` and `10.us.1.mdp` set 4 fs. So for a method without the masses these
  three are **made for 2 fs**: a new text in the system's folder, never in `inputs/`, with the same length and the same
  spacing in ps. Press the cell to see every line that is changed or added, and what is left as it is; the same lines are
  in *export how it was built*. A 2 fs file of your own, chosen for the variant, is used instead. **2 fs costs twice the
  steps of 4 fs for the same time**, so about twice the cluster time. Any other stage over 2 fs **stops the build**: *make
  it for 2 fs* is one press for awh, the pull, the walkers and the windows; nvt and npt need a 2 fs file, or the method the
  masses. The time step is checked again right before each `grompp` and each `mdrun` here, and before a
  system or a window is changed or built again. A system built before this check is only told so, in *progress* and
  *overview*; its submit line stays, and gmx-cypher doesn't submit it for you. **pdb2gmx's answers** are checked
  against your force field's own menus, built as pdb2gmx builds them from its `.tdb` files: for each sequence, what
  the answers pick for its first and last residue. Where the plan's `1 8 0 0` would pick another terminus (MET's menus
  start with the ethers' `MET1` and `MET2`), the build is stopped until that sequence has the answers that pick NH3+
  and COO- (`1 8 1 1`, one press). GLY's and PRO's own termini (`GLY-NH3+`, `PRO-NH2+`) count as NH3+. **What each mdp
  sets** lists every mdp the build grompps, the umbrella template among them, with the stages that use it, `dt`,
  `nsteps` as ns, and `pull-nstxout` (gmx's 50 when a pulling mdp sets none). A `#` before a value's `;` is part of
  the value to grompp, so each such line is flagged; in the umbrella template it is only noted, since each window's
  mdp writes the comment after a `;`. Your files are only read.
- **progress**: the last build, each system's step of all its steps and what the running step prints (as a terminal
  shows it: each line as mdrun's last `\r` rewrite left it), mdrun's own bar for minimisation, nvt and npt (its step of
  all, the time left, a minimisation's largest force against its tolerance, read as your notebook reads `mdrun -v`), the qq submit
  lines of the systems that wait for the cluster and what each waits for (awh and the pull; after *go on*, its walkers,
  its umbrella windows or both), and *cancel the build* (it stops the running step's process group
  and every system after it). A system stops at the first GROMACS fatal error, quoted with its stage, whatever the exit
  code (or at any non-zero exit with strict mode on), with a hint for the pull's two box errors; the others go on, or
  the build stops, as you choose. A failed system can be *resumed at the step that stopped* (in its folder, nothing
  before it rewritten, except a position-restraint include an earlier version wrote from `ff/`, which leads nowhere
  and is corrected) or *rebuilt anew* (its folder moved to `failed/` first, with `FAILED.txt`, once `qq jobs -e` says that no job of it waits or runs). A folder that
  exists is continued if a gmx-cypher build made it, skipped, or built beside as the next repeat, as you choose.
  A continued system goes on from the first step that is new, changed, not done, or done before a step it follows was
  done again; its umbrella windows go on each by
  itself, so a window added, changed or not finished leaves the others as they are, and a k changed and changed back
  is prepared each time. A value that only finished steps use (the salt, an mdp file's name) is not applied to them:
  the system's notes name it, and its `build.json` keeps the value that ran. It stops first, with nothing written, when a step it would run prepares a folder in which a
  cluster job already ran, runs or waits: a changed k would put another run input beside a finished run. The line names
  each folder and what still works, and a queued or running job's own folder. A
  walker whose preparation fails is moved to `9.multiwalker/failed/` and prepared again, once, from the start of the
  nearest working walker, as your notebook's retry does; an umbrella window, the same way, in `9.us/failed/`. A system
  with umbrella windows lists each one: its centre and its state (done once its `9.us.gro` exists; running, queued or
  failed as `qq jobs -e` said when the cluster tab last read it, with the job; a read that failed, or one of the
  finished list (which prints no folders), changes nothing; else prepared once its `9.us.tpr` exists, or missing). A failed window says what to do: qq refuses a folder that holds another job's runtime files, so run
  `qq clear` in its folder, then submit its script there again. gmx-cypher runs neither. Each window can be changed from
  this list, as from the summary and the overview (*Changing one window*, below).
- **summary**: the last build's summary (each system's charge before the salt, its ions, the pull's shortest
  distance, its time, its status and GROMACS's warnings by stage, as your notebook counts them), the pull report, the
  walker report (x output, o run input ready, – missing), *PMF · umbrella* (per system: a mark per window in its
  state, and each state's windows in words beside them, such as *done 1 · running 2 · queued 4, 5*; the newest WHAM job's minimum, where it is and its area, by the
  Matrix's own code at that job's temperature, with *result*; what changed in its windows since that job, when anything did; *WHAM in set-up*; *compare the last two
  profiles*, once there are two; a failed window's line; its windows, each of which can be changed there; and each
  window as the build prepared it: centre, k, the pull's frame it starts from and that frame's distance, and grompp's
  distance at the start) and the termini check; the summary is also
  written, once per build, to `<base>/logs/build_summary_<date>_<time>.log`.
- **overview**: every system under the base folder's `solutions/{method}/{saccharide}/{sequence}`, repeats included,
  or under another root inside the allowed folders with a path template a fixed number of folders down (`{method}`,
  `{column}`, `{seq}`, `{*}`). Each is *built here* (its `build.json` is gmx-cypher's) or *found* (built elsewhere;
  shown, never claimed). **Systems of one saccharide and sequence stand together**, each with its variant: by its record
  for one built here, *by its name* for one found, *variant not known* where the name says none. *also different* says
  what else sets each apart from the first one built here: box, salt, distances, windows, tiles, and each input file by
  its settings, as in "salt 0.15 M → 0.3 M". A 4 fs mdp file counts as made for 2 fs where the first system has a 2 fs
  file for that stage, so only what differs besides the time step is named. A file read in two versions, or a
  window with its own mdp, is *not known*. The heading names the system the others are compared with, or says *nothing
  else differs* when nothing did. *analyse these N* opens batch with them, and *free energy of
  these N* their PMFs together. The table has a mark per stage (*done*: its `.gro`; *started*: its folder; dashed: not in its
  plan), the walkers and windows done of all, the cluster's jobs as the cluster tab last read them, the PMFs set-up's
  finished awh and WHAM jobs left in the system's folders, and what is missing. A grid like the systems one chooses
  which systems to show. The listing goes by names: it reads only `build.json` and set-up's run records (each a file of
  at most 4 MB). The *plan* column then also reads the input files of the systems built here. Nothing is written. A folder that is not a system (no `build.json`, none of the solution builder's
  files, no stage folder) is skipped, with why. The overview reads at most 50,000 folders and 2,000 systems, and says
  when there were more.
  - **check N systems** reads each stage's run input, and each walker's and window's, with `gmx dump -s`: its
    temperature, its pull coordinate and its planned length. It adds what it finds to the table (a run input missing,
    one that reads nothing, no pull coordinate in a stage that pulls, a `ref-t` that differs between stages) and
    writes its report once to `<base>/logs/check_<YYYYMMDD_HHMM>.log`. One check reads at most 2,000 run inputs, and
    one runs at a time. How far each trajectory got comes from the end of its `.log`: one shorter than its run input asks is
    named, as in "9.multiwalker/3: 212 of 250 ns". A `.log` that doesn't end as a finished mdrun's does is named without
    a length: it is still running, or was cut short. The `.log` of a later part (`mdrun -noappend`) counts only its own
    part, so when that is shorter than asked, the check says that how far it got in all is not known.
  - **plan** compares each system built here with the build plan open now: *as the plan*, *differs* (with what), or *not
    known*, for a system built before gmx-cypher recorded what each step read. Values are compared with those each step
    ran with, input files by SHA-256, and the force field by its name only: a file edited in it isn't noticed.
  - **what would change** (under *plan*, and in progress) shows it for one system: each difference with the first step it
    touches, then stage by stage what stays, what would run again here, what you would submit again and what waits for
    the new pull, with the files that would be set aside and how long the cluster ran them. A stage runs again only with
    what depends on it: a changed AWH mdp touches AWH alone. `-maxwarn`, *strict*, the plan's name, a qq script and an
    mdp whose settings are the same make nothing run again. A stage the plan has off is compared too, but nothing of it
    runs again. Looking writes and starts nothing.
  - **change it** (at the end of that panel) does it, one of two ways. *Build it beside*, recommended since the system
    has results, builds a new system with the change under a name of its own, made from it (`hmr+fast+6_salt0.3`) and
    yours to edit; the first one isn't touched. *Change it here* asks for a second press: what the change replaces moves
    to `replaced/` in the system's folder, never deleted, and the build goes on from there. Minimisation, nvt and npt
    run on your computer again; awh, the pull, the walkers and the windows are prepared, and submitted only with
    *submit them for me* on. *again…* beside a stage does that stage and what comes of it once more, without a change,
    by the system's own plan. An analysis's results stay where they are.
  - What could not be done again is said beside the button, which then can't be pressed: an input that is gone, or a stage
    the plan has off whose files a later stage needs. So is anything that changed in those folders since the page showed
    them, on the press.
  - gmx-cypher runs `qq jobs -e` first and refuses while a job of these stages waits or runs. When qq can't be read,
    nothing moves until you tick that you looked. A job submitted in the second between that answer and the move can't
    be seen. If a move fails, or gmx-cypher is stopped between two, every file goes back; if a step of the new build
    fails, what was set aside stays there, and *resume* goes on at that step.
  - **build it again exactly…** (the same panel) builds the system's next repeat (`…r`, `…r1`) by its own record: its
    values and its own windows, the same commands on the same files. First it lists every input as *the same as then*,
    *changed since* or *gone*, by SHA-256. A changed mdp file can be read from the copy the system kept, if you tick
    that; an input that changed and has no copy stops it. The force field is known by its name only. It says which
    windows and walkers started another way, whether a topology was edited by hand on the way, and the GROMACS version
    then and now. For a system from before gmx-cypher recorded its inputs, the new one's notes list the files taken as
    they are now, and don't call it exact. Exactly means the commands and the files, not the trajectory: the random seeds are new.
  - **export how it was built** saves a readable text, `how_<method>_<saccharide>_<sequence>.txt`, from the system's
    record alone: versions, each input's SHA-256, the values, what was worked out on the way (net charge, ions, each
    walker's and window's frame), every command in order with its answers, and what was changed since. What isn't
    recorded, it says so. It writes `BASE` for your base folder's path. It is not a script.
  - **windows** (under *stages*) opens the umbrella windows of a system built here, whichever build made it, with
    what can be done to one (*Changing one window*, below) and its *WHAM in set-up*.
  - **analyse** opens set-up's batch mode with the overview's root, its template followed by the walkers', AWH's or
    the windows' trajectories (`9.multiwalker/{run}/9.multiwalker.xtc`, `7.awh/7.awh.xtc`, `9.us/{run}/9.us.xtc`),
    and only the matches in the systems shown ticked. You choose the recipe there, preview, and press run.
  - **free energy of these N** (in a group's heading) opens that card for all of them: one kind of PMF at a time, starting
    with the kind most of them have, the newest of each system under its method's name, and which have none yet. *one
    graph in compare* draws them together, for example one method in its four variants.
  - **send PMFs…** (with a vault set) opens one table before anything is written: the newest PMF of each method of the
    systems shown, what its set holds, the row, column and run where the Matrix will put it, and whether the project has
    it already, or why it can't be sent. Untick what should stay here; what is already there, out of date or waiting in
    the inbox starts unticked. *send N sets* then sends each into a folder of its own (*Where files go*); one that fails
    doesn't stop the others. Afterwards it says how many were sent and what to press in the Matrix.
  - **free energy** (under *PMFs*) opens a system's card: the newest PMF of each method (*AWH*, *multiwalker AWH*,
    *umbrella*, the names used on every page and in every export), the older ones a press away. Each has when it was
    made, its temperature and where that comes from, its range, minimum, where the minimum is, its area and what its
    band means. The numbers are over each method's own range, as in the summary, or all over the range the chosen ones
    share; +2kT ln r is on for a distance in space and can be switched off, or changed to +kT ln r; any other pull starts
    with no correction, and the card says why; the mean of the last tenth of the points is at zero either way. The card says when a minimum lies at the edge of its range, below the first window or in a
    stretch the WHAM result marks, and when the temperatures differ. *One graph in compare* draws the chosen ones
    together, with the card's correction and temperatures; what compare holds already stays there, hidden. *send all
    methods…* opens the table of *send PMFs…* for this system alone.

    A PMF's files are read when the card opens, each checked against its job's record. An AWH record made before batch
    7c has no temperature and an umbrella record no `dim`: `gmx dump -s` reads them from that job's own run input, if
    it is still the same file; when it is gone the card says so and you type the temperature.
- **From a build to analysis**: the summary's *analyse the walkers in set-up* (or *awh*) opens set-up's batch mode
  with the build's `solutions/` as its root and a path template by the notebook's names
  (`{method}/{column}/{seq}/9.multiwalker/{run}/9.multiwalker.xtc`); you preview, choose, and press run.
- **A built system's PMF**: the multiwalker one (the walkers share one bias, so `gmx awh` on walker 1's energy file
  gives it). Once the walkers ran, the summary's *PMF in set-up* fills set-up's AWH command with walker 1's
  `9.multiwalker.edr` and `.tpr` (inside the allowed folders only). Its result is sent to the vault as every AWH result
  is. The summary then shows the newest PMF's minimum, where it is, its area and its range, by the Matrix's own code at
  the run input's temperature (a job from before 7c: walker 1's `ref_t`), with the correction its free-energy card
  starts with, named: +2kT ln r for a distance in space, none for any other pull. Before batch 7c it was +2kT ln r
  for every pull, so these numbers change for a pull that isn't a distance in space.
- The build being planned is kept in this browser.

### Umbrella windows

Umbrella sampling from the pull, a second way to a PMF beside the walkers; the stage is off until you turn it on, and
either or both may be on.

- **The windows** are yours, in the build plan: each a centre (nm) and a force constant k (kJ mol⁻¹ nm⁻²). The default
  is the walkers' eight distances at k = 1000; a second preset is 0.40–1.10 nm. Centres are unique and above 0. Each
  window has a number of its own and the folder `9.us/<n>`. It keeps both when another window is added, moved or taken
  out, and its number is not given to another. The lists are in order of the centres, so a window 9 added between 3 and 4
  stands between them.
- **The predicted overlap** of each pair of neighbours is shown in the build tool and in systems, with *how the
  predicted overlap is calculated*: kT from your template's `ref_t` (310.15 K until it is read), σ = √(kT/k), and the
  shared area of the two Gaussians, one pair worked through. It assumes a flat profile. A card under the table draws
  each window's Gaussian; press it to open it larger. A pair below the threshold (*settings → charts*, 0.05) is red in
  the table and the picture, and said; the build goes on.
- **Checks before anything runs**: a centre past 0.49 × the smallest box edge of a system's `6.eqnpt.gro` stops the
  build (grompp would refuse that window); a `#` comment in the template is a note, since each window's mdp writes it
  as `;`; a template that sets no `pull-coord1-k` or `pull-coord1-init` is refused.
- **What it prepares**, once the pull's `pullx.xvg` and `.xtc` are there (until then the system waits, as for the
  walkers): for each window, `start.gro` (`trjconv -dump` of the pull's frame nearest its centre, among the frames the
  `.xtc` holds: their times from `8.pull/8.pull_mdout.mdp`'s `tinit`, `dt` and `nstxout-compressed`), `9.us.mdp` (your
  template, `inputs/10.us.1.mdp` by default, line for line with the window's k and centre), and `9.us.tpr` and
  `9.us_mdout.mdp` from grompp. A frame more than 0.10 nm from its centre is said. grompp's reference at t = 0 must be
  the centre, or the window fails in words (`pull-coord1-start = yes` would add the start distance to it). Each
  window's centre, k, frame time, its distance in `pullx.xvg`, and grompp's distance at start and reference are in the
  system's `build.json`. A window whose grompp fails is set aside in `9.us/failed/` and prepared once more from the
  start of the nearest working window. Continued with a centre changed, that window takes its frame again, nearest the
  new centre; with a k changed, its `9.us.mdp` and what comes after it are made again; the other windows' files stay as
  they are. Once that window has a cluster job, the build stops instead: change it as below. A window added gets its own folder and its own
  submit line; one taken out of the plan keeps its folder, and its submit line is no longer offered. A system whose
  windows you changed on the page keeps its own when a build plan is continued on it, and the preview says so. A resume after you put the template right writes the failed window's
  mdp again from it.
- **What it submits**: one qq job per window. Once every window is prepared (a failed one rebuilt first), each gets
  its own script, `<base>/scripts/us/<method>_us_<sequence>_<n>.sh` (kept if it exists), copied into `9.us/<n>/`:
  `mdrun -deffnm 9.us -cpi 9.us.cpt -px 9.us_pullx.xvg -pf 9.us_pullf.xvg`, resubmitted until `9.us.gro` exists. Its
  submit line runs it in its own folder; with *submit them for me* on, gmx-cypher runs that line, once per window. The
  stage's profile is MetaCentrum's GROMACS 2025.4 unless settings say otherwise.
- **Changing one window** of a built system, also after it ran: *change* on its line in progress, the summary or the
  overview. Before each press the page says what will be moved and written, and it never touches another window's files.
  - **rerun…** moves the window's folder to `9.us/replaced/<n>_<stamp>/` (a result in it stays where it is) and prepares the window again: *as it
    was* (its own mdp and start frame, and grompp again: a new random seed if the mdp draws one); *from another
    start frame* (the pull's nearest its centre, or a finished neighbour's last frame, after which the two are no
    longer independent starts); *with another k or centre* (its own mdp with only these changed; another centre takes the pull's frame nearest it); or *after I changed
    the mdp template*, with the settings that change listed. The overlaps with both neighbours stand beside the ones
    it has now.
  - **add a window…** takes a centre and a k, and shows the overlap with both neighbours as you type. Where two
    neighbours overlap too little it offers the centre that overlaps both equally. Its mdp is your template as it is
    now; settings that differ from a neighbour's are listed, with a button that takes the neighbour's. It starts from
    the pull's frame nearest its centre, or from the nearest finished neighbour's last frame when the pull's
    trajectory is gone.
  - **leave it out of WHAM** moves nothing: set-up names the window and doesn't tick it. **take it out** moves its
    folder to `9.us/removed/<n>_<stamp>/`. **put back** undoes either.
  - Once WHAM has run, an overlap says *sampled* where it comes from both windows' histograms, and *half sampled* for
    one window's histogram against the other's predicted curve.
  - **A window whose job waits or runs is not touched.** Before a folder is moved, gmx-cypher runs `qq jobs -e` again
    and reads qq's `.qqinfo` in it, and names the job; it doesn't end one. When qq can't be read, nothing is moved until
    you tick that you looked and the window isn't running. If a step fails, or gmx-cypher is stopped in
    the middle, the folder that was there is put back (at the next start) and the half-prepared one goes to
    `9.us/failed/`.
  - The system's `build.json` keeps the windows as they are now, and each move with when and why. Your saved build plan
    stays as it is. gmx-cypher submits the window only with *submit them for me* on; otherwise it shows the submit line.
  - Not there yet: running a finished window longer, and putting a *replaced* folder back from the page. A single walker
    can't be changed this way at all, since the walkers share one bias.
- **WHAM in set-up**: once two of a system's windows have their run input and their pull forces (`9.us_pullf.xvg`,
  written by the cluster as the window runs), the summary's *WHAM in set-up* opens set-up's `gmx wham` on that
  system's `9.us` folder with the template `*/9.us.tpr` and the pull forces, as your notebook's WHAM reads them, and
  finds the windows at once. It ticks the finished ones (those with their `9.us.gro`). A window that hasn't finished,
  that has no pull forces, that you left out or that the system's plan doesn't have is named and not ticked; you can
  tick any that has its pull forces. One in `9.us/failed/`, `replaced/` or `removed/` is a folder further down, so it is
  not found. Windows that were added or rerun are named, because their first part is equilibration, and `-b` leaves out
  that time of every window. The outputs go to `9.us/wham/`. The options of the last
  WHAM job are kept, except its range (`-min`, `-max`, `-e`), which belongs to another set of windows; *more options*
  opens when one of its options is set. Nothing runs until you press run; positions (`pullx`) are one click away. Outside the allowed folders, the summary says so in place of the
  button.
- **When the PMF is older than its windows**, the summary and the overview say which window was rerun, added, taken out
  or left out since its WHAM job, or has finished or run on, with the date where one is known. Make WHAM again: the
  older result stays, and *compare the last two profiles* draws both on compare's one graph.
- **The umbrella PMF's numbers in the summary changed in batch 7c.** They are now taken from 0.25 nm, where the
  project's AWH starts, to the last window's centre; the zero, the mean of the last tenth of the points, comes from
  that range too. Before, they were taken from the whole profile, whose far end can be bins without a sample. On the
  test set (300 K, +2kT ln r, the tail at zero):

  | points that count | minimum | at | area |
  |---|---|---|---|
  | before: the whole profile, 0.257–0.795 nm, 200 points | −5.760 kJ/mol | 0.276 nm | −0.767 |
  | now: 0.257–0.697 nm, 164 points | −4.325 kJ/mol | 0.276 nm | −0.180 |

  The range stands beside the numbers, and so does a minimum that lies below the first window's centre or at the edge
  of the range. Change either end in *settings → charts* (as `gmx wham`'s `-min` and `-max`, without running it again);
  a coordinate that isn't in nm counts between its first and last window's centre. AWH's numbers are the same as before.

A method's variant decides its hydrogen masses and its water; one chosen nowhere, as in every plan, draft and system
from before, is what the name says (`hmr`, `fast`, in small letters). With the *hydrogen masses* tile off, a method that
has them can't be built, and a system's variant never changes under it. awh, the pull, the
walkers and each umbrella window get a qq script and its `qq submit` line. *Settings → SymBuilder · qq scripts* chooses each stage's profile
(the notebook's three: MetaCentrum's GROMACS 2025.4 cuda and 2022.3 plumed, LUMI multidir; the walkers run together
with `-multidir`, so theirs needs an MPI gmx), the queue, and *submit them for me*, off by default: off, you submit
each line; on, gmx-cypher runs `qq submit -q <queue> <script>` in the step's folder, and nothing else. The line printed
and the command run name the same queue. Every script is continuous (`# qq job-type continuous`, qq 0.9.0 or newer) and
carries no `# qq loop-end`, which qq ignores for a continuous job. LUMI's scripts carry no account line yet: LUMI
needs one, so add it to a LUMI script before you submit it. *Settings → SymBuilder* also takes the python (with PyMOL and
gromologist) that builds will use: `python3`, `python`, or a path to one.

## Set-up

Three steps, **inputs · groups · command**, each at an address of its own (`#setup/inputs`, …), so a reload keeps the
step and back and forward work. *one trajectory* or *batch* switches the mode.

1. **Settings.** Check that `gmx` reads *ready*. Add the folders with your simulations under *allowed folders*; the
   file browser shows only those. To send results to the Matrix, set your *vault folder* and the *connected project*:
   its folder pattern names your jobs (`WRWYCR · HA · walker 1 · rdf`), it is the default for sends, and it owns the
   saved compare views. The address where you open the Matrix gives the link after a send.
2. **inputs.** Browse to a run and click its trajectory (`.xtc`, `.trr`, `.tng`). The run input (`.tpr`), structure
   (`.gro` or `.pdb`) and an index (`.ndx`), if any, are suggested from the same folder, each with its reason; change
   any with *pick*. Small GROMACS inputs can also be uploaded or dropped anywhere on the page (a drop is split by kind:
   inputs go here, results go to compare, and the page says where each went). gmx-cypher checks that the structure,
   the run input (`gmx dump`) and the trajectory (`gmx check`) have the same number of atoms, and that an index fits.
3. **groups.** What the command calls them: a reference and selections for most, one group for `rmsf` and `gyrate`,
   the fit group then measured groups for `rms`, the carbons in tail order for `order`. Each has a name (one word, the
   curve's name) and a hue; the reference is drawn in ink.
   - *click* an atom in 3D to add or remove it, *shift*-click for its residue, *alt*-click for that atom name in every
     residue of its name, into the group being picked;
   - *+ rule*: residue name, residue numbers, atom names (`OH1, OH2 OH3 and OH4`, in every residue of a name), element,
     or a group of your index file; or type atom numbers (`43-3239:4, 5`). Shift+Enter adds a rule and keeps the form
     open for the next one in the same group.
   - For rdf, atoms shared by the reference and a selection are flagged, with `-excl` or removing them offered. *check
     sizes with gmx* counts every group with `gmx select`.
4. **command.** Pick the command (see *Commands*). Every option the form offers comes from your `gmx <tool> -h`, with
   its default and what it changes; a changed one shows *changed · default …* (click to reset). Options gmx would
   refuse are named before you run. The command on the right is exactly what will run, with the answers it reads on
   stdin. *run* confirms each group with `gmx select`, writes the index, and starts gmx; the job keeps going if you
   close the page.

**Recipes** (command step): save the options, groups, file name and folder under a name, load them again for another
trajectory of the same system, export or import them as JSON.

**Batch** (set-up, *batch* mode): one recipe over every trajectory a path template finds under a root, for example
`hmr+fast+6/{column}/{seq}/9.multiwalker/{run}/07_md.xtc`. *preview* lists every match, its fields, the inputs beside
it, each group's atom count there, and any problem; nothing runs until you press *run*. A template with two tokens that
touch (`{method}{column}`), with `**` beside a token in one name, or with more than three in one folder or file name, is
refused: matching it could take minutes. The queue runs a few at a time
(2 by default); *cancel all* stops them; *send all to vault* sends each by the same rule as a single send. A PMF among
results rerun together is listed and not sent: it goes as a set, from its own page or with *send PMFs…*.

## Results

*results* is the jobs list and, beside it, the selected job's result (`#results/<job>`).

- **The list**: a display name per job (from the connected project's pattern, else the job's title), its status in
  words, and its progress. Search names, groups and folders; filter by command, status, batch, folder and day made;
  the filter is in the address. Click one; ⌘/Ctrl-click or its box adds or removes one; Shift-click takes a range.
  Two or more open compare in the detail pane; **D** does too, from anywhere.
- **A result page**, the same order for every command: the actions (*compare*, *compare with…*, *send to vault…*,
  *open in set-up*, *export*), the charts with their numbers, the settings and the groups as gmx counted them, then,
  folded, the files, the command and the log. A finished RDF shows both peak rules, named: the **maximum** (a filled
  dot) and the **first shell** (hollow: the highest point of the first stretch where g(r) is above 1). Where curves stay above 1 far out, set the
  distances the first shell is sought between, in *settings → charts* or on compare's interaction matrix: every RDF
  then uses them, and says so beside each first shell. The log shows its last 64 kB, with *show all*.
- **Charts**: titled by what they show and of which system ("RDF – o111/MMMMMMMM", "PMF – umbrella – o111/MMMMMMMM");
  the template is in *settings → export*: `{analysis} – {column}/{sequence}`, with `{project}`, `{method}` and `{run}` if
  you want them. A tick about every 45 px, in steps of 1, 2, 2.5 or 5, with a light line halfway; *settings → charts*
  sets a step for nm, deg, ps or kJ/mol. Several curves have a legend that names each by what tells it apart.
- **Labels**: a group can be given a label (its name in charts, compare, CSVs and exports); the record, the index, the
  `.xvg` and anything sent keep gmx's names.
- **Run diff**: with two jobs selected, *diff* shows only what differs between their records (options with their
  defaults, frames, inputs, groups with the atoms added and removed, gmx and its environment); the equal fields are
  counted and shown on asking. A result's *compare with…* does the same against another job, a record on disk, or a
  record copy in the vault. An input moved but the same (by SHA-256, else size and time) is equal.
- **Out of date**: a result whose input is another file by now says so in the list and on its page: "out of date: its
  trajectory is newer, 41 GB → 96 GB". So does an umbrella PMF whose windows were rerun, added or ran longer, and the
  summary marks a walkers' PMF older than walker 1's energy file. Sizes and times are compared first, then the SHA-256
  where the record has one. An input with the size it had and another time, and no SHA-256, is *touched since*: a copy,
  or a rerun of the same length. *input gone* is one no longer at its path. These two are on the result's page and in
  the filter, not in the list.
- **The filter *inputs*** lists the results by those words, and says how many it has checked so far: the ones listed
  first, at most 300 files a second. They are looked at anew when you open *results*, and a result when you open it.
- **rerun N in a batch**, under that filter, runs the listed (or ticked) results again, each by its own record: the same
  command, groups and options on the inputs as they are now, beside the old result, which stays. An energy's terms are
  found by their names, and a WHAM reads the windows set-up ticks now: one you had ticked yourself is left out, and
  named. Left out, and said: one whose input isn't there, one rerun already or waiting to be, one whose groups are picked
  by number while the structure changed, and a WHAM with a window that hasn't finished, or whose run inputs have another
  temperature now; use *open in set-up* for those.
  Afterwards both pages offer *compare old and new*.
- **Archive**: select jobs that have ended and press *archive*: their files move to the jobs folder's `archive/`
  (a move, never a copy or a delete, never over another file), and they are not read at start. *archived* lists them,
  each with *unarchive*.

## Commands

Each command runs from one definition: the inputs it needs, the options it offers, its file names, what gmx would
refuse (said before anything runs), and which file goes to the vault, typed as the Matrix types it (checked with the
Matrix's own `detectAna` on real GROMACS output). Where GROMACS 2024 replaced a tool (`hbond`, `gyrate`), the picker
greys out the one your gmx doesn't have, with the reason. Times are in ps and files keep xmgrace's `@` lines.

**Trajectory and groups:**

- **`gmx rdf`**: g(r) of each selection around the reference (`-bin`, `-rmax`, `-norm`, `-selrpos`/`-seltype`, `-excl`,
  `-cut`, `-xy`, `-surf`, frames). Vault: g(r), typed RDF; the cumulative number (`-cn`) stays here.
- **`gmx distance`**: from the reference to each selection over time, between centres of mass or of geometry, or atom
  by atom. Vault: the averages, typed Distance. The histogram and every distance stay here.
- **`gmx hbond`** (GROMACS 2024 and later) and **`gmx hbond-legacy`** (before): H-bonds between the reference and one
  target, each tool by its own criteria, never mixed. Vault: the count over time, typed H-bonds.
- **`gmx rms`**: the RMSD of the fit group and of further groups after the same fit. Vault: typed RMSD.
- **`gmx rmsf`**: one group's fluctuation per atom or per residue. Vault: typed RMSF. Compare paints it on the structure.
- **`gmx gyrate`** (2024 and later; `gyrate-legacy` where it is missing): one group's radius of gyration over time.
  Vault: typed Rg.
- **`gmx mindist`**: the minimum distance from the reference to each group; the contacts within `-d` when asked (kept
  here). Vault: typed Distance.
- **`gmx density`**: the density of each group along one box axis (`-d` X, Y or Z), in slices (`-sl`); by mass,
  number or charge, or electron density once an electrons file (`-ei`, inside the allowed folders; recorded with its
  SHA-256) is given. `-center` bins around
  the first group's centre each frame (a bilayer stays put while the box breathes); `-symm` symmetrises the profile.
  One curve per group, the units as gmx writes them. Vault: typed Density (every curve).
- **`gmx order`**: S_CD per carbon of a lipid tail. The groups are the carbons in tail order, one per carbon (at least
  three); with an index file in inputs, *take the N groups of <index>* makes them in one click. gmx gives S_CD for the
  carbons between the first and the last (each from its neighbours). Vault: S_CD (`-od`), typed Order parameters; the
  order tensor (`-o`) stays here. Its own known issues, quoted on the result: it suits saturated carbons and
  united-atom force fields.

**An energy file:**

- **`gmx energy`**: terms from the file's own menu; each term's average, error estimate, RMSD and drift, a drift larger
  than its error flagged. Vault: typed Energy.
- **`gmx awh`**: the PMF of each stored frame (the last, every N-th, or all), drawn along a ramp from the oldest to the
  newest, with its **convergence**: how far each frame moved from the one before and from the final one (frames aligned
  by their mean; no threshold). The axis unit is read from the run input with `gmx dump -s` when the job starts, or the
  page says why it keeps gmx's label. A **correction** can be put on every frame, as below. Vault: the last frame,
  in kJ/mol, as gmx wrote it, in a *set* (*Where files go*).

**Window lists:**

- **`gmx wham`**: umbrella windows found with a folder template; the temperature read from the run inputs. The profile
  with its bootstrap band, the histograms along a ramp in their order along ξ, and the overlap of each pair of
  neighbouring windows; the two charts share one x range and one pointer. **Hatched red, with its word**, on both: two
  neighbouring windows that overlap less than 0.05, and bins between the windows with no samples or with under 0.5 % of
  the mean count (GROMACS's own rule, which gmx wham applies to the last 5 % of the bins alone). Both thresholds are in
  *settings → charts*. What lies beyond the first and last window is grey. The marks change no number. Vault: the
  profile, its error and the histograms, in a *set*. Each window's
  centre and k, read from its run input (`gmx dump -s`, pull-coord 0), stand beside its histogram's peak. A built
  system's windows are named by their own numbers, others by their place in the lists with their folder; a window
  whose centre could not be read is named, and its histogram's peak stands in for it. The marked bins between the
  windows' centres are also named under the profile, by number and place; those beyond, at its ends, are counted. A bin
  is empty when the histogram file has no count in it or gmx wham says *no data point in bin*. With a b-hist bootstrap, the result says when fewer than 10 histograms cover a point,
  as gmx wham's help asks for. *More options* has the profile's range (`-min`, `-max`, passed with `-noauto`, which
  gmx wham needs to use them) and `-ac`.

**A correction on an AWH or WHAM result**, above its PMF: *none*, which it starts with each time, *+2kT ln r*, *+kT ln r*
or *your formula* (*Compare* explains them). The page suggests one from the run input's pull coordinate and never puts it
on by itself. With one on, a line says the correction, its temperature, the zero, and the minimum and area of the last
frame or of the profile with their range (of several AWH biases, each one's last frame). The figures and the HTML page
name the correction, its temperature and the zero; the CSV says all of it and holds the points drawn. A frame whose file
is gone or empty, or for which a formula gives no numbers, is not drawn and is named. The job's files stay as gmx wrote them. WHAM's bootstrap band stays with +2kT ln r and +kT ln r, and is left out with a formula.

## Compare

`#compare?jobs=…`: the results of any command, side by side (*each result*) or on one graph (*one graph*, like
quantities only: the same x and the same y unit, else the reason in words). Sources: *jobs* (the list's selection),
*on disk* (records found under a folder of the allowed ones), *vault* (the Matrix vault's PMFs, and its RDFs, each
with its row's structure) and *files* (dropped or picked, never kept; a table in a `.dat` or `.txt` too, dropped while compare is
open).

- **Interaction matrix**: above everything else whenever an RDF is shown. A row is an RDF's reference, a column a
  selection, and a cell the *maximum* or the *first shell* of that g(r), as the RDF's chart marks it; point at a cell,
  or move with the arrow keys, for its r. The *first shell* can be sought between two distances, in nm. Where an RDF was run with `-cn`, a cell can also show the *coordination
  number*, gmx's n(r) at one r you type, the same for every cell. A group is the same column in every RDF by its atoms, else its name. Two
  references of one name with different atoms are told apart by their file and named below. Press a cell to open it: its
  two groups ringed on the structure, its RDF, and its *H-bond occupancy*, the share of frames with at least one H-bond
  between the two groups, read from a finished `gmx hbond` job on the same trajectory. Without one, the cell says how many
  runs it would take and opens set-up's batch with the two groups and the trajectories of the RDFs compared; nothing
  runs until you press run there. Distances and contact lifetimes per cell are not offered yet.
- **Fingerprints**: RDFs of more than one trajectory make one fingerprint each, named by the last folders that tell the
  trajectories apart. Show them *all in one* matrix, *side by side* on one scale, or as the *difference* of two you choose,
  the first less the second. References pair by gmx's name of them, whatever you renamed them to; a name that stands more
  than once on a side pairs by the name of its RDF too, and where that doesn't settle it no difference is made, and it is
  said. A cell only one of the two has is grey, and what only one has is named below. An `.xvg` dropped on its own is
  placed by its header, which names the trajectory and the reference.
- **Each result**: a card per result with its structure beside its chart. RDF cards plot groups (click a group's atom
  or chip; ⌘/Ctrl-click adds); RMSF is painted on the structure; H-bond pairs, distance and mindist lines are drawn on
  it; `gmx rms` names its fit group. RDFs whose groups match can be morphed into one card (*morph with…*).
- **Names**: a graph of several results is titled by what they share, and its legend names the rest: "MMMMMMMM" and
  "PPPPPPPP" for two sequences of one saccharide, "o111/MMMMMMMM" and "pg/PPPPPPPP" for two saccharides. The legend
  has the fewest names that tell the curves apart, and always the saccharide, the sequence and how a free energy was
  computed where they differ. Without a connected project, records of the same name are told apart by the folder that
  differs, as jobs are: "awh_7.awh · original+6" and "awh_7.awh · hmr+6".
- **Free energies on one graph**: AWH, multiwalker AWH and umbrella together, each named by its method. An RDF, or a
  file not known to be a PMF, is left out with the reason. One line under the graph, in the figures, the CSV and the
  HTML page says the correction, the temperature, the zero and the points; a table gives each PMF's range, minimum, where
  it is, area, temperature and band. A figure has no table, so it lists each one's range below it. A point for which the
  file has no number (`nan`, `inf`) is left out and counted. Two files given one name also show their files' names. An
  AWH file with more columns (`-more`) is drawn by its PMF.
  - *correction*: none, which it starts with; *+2kT ln r*, the Matrix's, for a distance in space; *+kT ln r*, for a
    distance in a plane; or *your formula*; each at the PMF's own temperature. A line suggests one from the pull
    coordinates (its geometry and `dim`). A PMF whose temperature is needed and isn't known is left out until you type it.
  - *your formula*, `y′ = f(x, y, kT, T)`: x the coordinate, y the PMF as written, kT and y′ in kJ/mol, T in kelvin; with
    + − × ÷ ^, parentheses, numbers, and ln, log10, exp, sqrt, abs, min and max. `y + 2*kT*ln(x)` is +2kT ln r. It
    has at most 200 characters and 50 levels of parentheses. What can't be read is said, and the graph keeps the last
    one that could; a comma between two digits is refused, because `min(y, 2,5)` could mean two things: write 2.5, or 2, 5
    with a space. A point where it gives no number is left out and counted. It is kept with the view and named in every
    export; it is read by a small parser and never run as code, also when it comes from a view somebody else saved.
  - *zero*: *as written*, each file's own; *minimum at 0*, each one's lowest point in its range; *tail at 0*, the mean
    of the last tenth of its points in the range all of them share; *equal at a line*, at the first vertical line you
    place. It starts with the minimum at 0; with the tail at 0 for +2kT ln r and +kT ln r; and with a formula, with
    the zero the formula gives, or `y - 2.5` would change nothing.
  - *points*: each over *its own range* (an umbrella PMF's is in settings → charts), all over *the range they share*,
    or *whole curves*, whose numbers are still over their own range.
  - *differences*: the others minus the one you choose, on its points in the range they share. Each has its RMS and
    its largest difference, once the mean difference is taken out, since every file has a zero of its own.
  - *the integral between two lines*: ⌘/Ctrl-click the graph at two places, and "∫ from 0.5 to 0.6 nm" gives ∫PMF dr
    for each curve as it is drawn, by trapezoids, over the points that count. Above and below zero both count, unlike
    the *area*, which is the Matrix's and counts only what lies below zero. A PMF one of the lines misses is said to have
    none. With *equal at a line*, the first line is the zero's, and the next two are the integral's. The figures, where it
    is written *integral*, the CSV and the HTML page have it too. *One graph in compare* of another system starts without
    the lines.
  - a dropped file can be called a PMF beside its name: you name its method, and its first two columns are read as nm
    and kJ/mol.
  - a view saved before batch 7c opens as it was: whole curves, as written, no correction.
- **Same scale** (x, y, or both) makes like charts share their axes; a card can keep its own.
- **Line styles**: each curve's dash, width and shade, from its legend; kept with the view.
- **Marks and lines**: click a chart to mark the nearest point, ⌘/Ctrl-click for a vertical line, ⌘/Ctrl-Shift-click
  for a horizontal one (as in the Matrix); each with a note; carried into every export and the CSV.
- **Saved views**: *views* saves what compare shows (its sources, how it shows them, the labels and marks) by name,
  with the connected project, in the vault's gmx-cypher folder; *open* brings one back. A name is used once: nothing is
  replaced. A view keeps only its sources' state, each record by its path relative to its allowed folder; two records
  that would be saved under one path are refused, in words. Without a connected project the working state stays in this
  browser only.
- **A vault RDF** gets its groups' atoms from the job that wrote it: one of this gmx-cypher's, found by the file's
  SHA-256, else the record copy the sending gmx-cypher kept in the vault (*groups from … (its record in the vault)*).
- **A vault PMF** comes with what the Matrix has of it: its method, its temperature and its error, drawn as the band
  (± σ, with the number of bootstraps). It is read by the Matrix's own code, whatever its units, and each point is as
  its file has it. An umbrella PMF whose set gave the windows' centres has its numbers over the same range as its job
  here. The vault doesn't say what the pull coordinate was, nor where windows overlap too little, so no stretch is
  marked; when a range was typed in the Matrix, the card says so and compare keeps its own. One of this gmx-cypher's
  jobs is drawn without a band in compare.

## Exports

Every chart has *export*: **SVG, PDF and PNG** drawn by the Matrix's own figure code (so they look like the Matrix's),
**CSV** (every curve at gmx's own precision, with `#` lines for the command, gmx version, record, source SHA-256, the
groups' labels and atoms, and the marks), and **HTML** (the interactive page, offline, carrying its data and the code
that draws it: *(de)Cypher*). **E** exports the chart you hover or focus. A result page's *export* takes all its charts;
compare's *export* takes the interaction matrix, every card's chart and the one graph, with like quantities only, as on
the page; the dialog names what the one graph leaves out. The matrix also has its own *export*; its CSV has a line for
each cell with both values and their r. In SVG, PDF and PNG its column names stand level, each on its own line, because
these formats' writer can't turn text. The export takes the view shown: all fingerprints in one, side by side (one below
another), or the difference, whose CSV has both values, each with its r, and the difference.

A file has its chart's title. Its ticks suit its size, by the page's rule; a step set in settings → charts counts
everywhere. The HTML page draws what the page does, except that an RDF there always has both its marks, the maximum and
the first shell, whatever compare's *marks* says. SVG, PDF and PNG draw the page's chart too, with its error band, its
marked stretches and its light lines; the words of marks that have no room in a narrow figure stand below the plot. One
curve has no legend: its name is under the title. A WHAM profile's figure has the histograms under it, on one x axis;
the histograms' own *export* gives them alone. What a free energy's numbers rest on (its correction, temperature, zero
and range) and an integral stand below the figure over its whole width, wherever the legend is.

*Settings → export* (the Matrix's own export preferences): the default format, the size and text size, the theme (light,
dark or print), where the legend goes, the PNG resolution, several charts as one PDF of pages, a file each or one grid,
and the file name template (`{file} {project} {sequence} {column} {run} {command} {group} {date}`).
A structure exports as a PNG of the view as drawn.

## Keys

Press **?** anywhere for every key, from the one registry; *settings → keyboard* rebinds any of them (a clash is said
in words; Escape keeps the old key). The usual ones: **D** compare, **E** export, **?** this list; on a structure **F**
fit, **R** reset, **B** box, **H** hydrogens, **C** held + click to rotate around a group; in compare **L** labels and
**[ ]** to step through the one graph's lead. Keys are ignored while typing.

## Atom picking

- **Atom names as a list:** `OH1, OH2 OH3 and OH4` (commas, spaces or `and`); the rule says so in words, with its atom
  count, and a name the structure lacks shows "0 atoms".
- **Colours:** atoms keep their element colours and a group is a halo in its hue; *group hues* draws the group's atoms
  in its hue and the rest in grey.
- **Styles:** ball & stick · sticks · spheres · lines · cartoon, the same names in every 3D view; one a view can't draw
  is shown disabled, with the reason.
- **Centre of rotation:** hold **C** and click an atom to rotate around its whole group; each group card's *centre*
  does the same from the keyboard.
- **The periodic box:** the structure file's own box, with how many atoms lie outside it; **B** shows or hides it.

## The cluster view

The *cluster* tab lists your cluster jobs: `qq jobs -e` (`qq jobs -a` with *show finished*) merged by job number with
`gmx-eta -a`'s time left. Each job: its state in words and hue (qq's queued, running, exiting, finished, held, suspended,
waiting, moving, and failed, shown as an error), CPUs, GPUs and nodes, runtime and walltime (a day reads
`1d 00:00:00`), the input folder `qq jobs -e` printed, the ETA and when it finishes in your time zone, and a warning in
words when it needs more than its walltime left.

- **A job that ended**: running at one read and gone at the next, it is *no longer running* (*finished* only when
  `qq jobs -a` says so). It offers *run <recipe> on <its input folder>* when that folder is inside the allowed ones
  (else it says why): one click opens set-up in batch mode with that folder and recipe. Nothing runs until you press
  *run*. A job that failed (qq's `X`) is shown as failed, with its input folder, and is never offered for analysis
  or *go on*.
- **Set-up:** both tools run on this machine, as you run them: start gmx-cypher where `qq jobs` works, after `kinit`.
  If they are not on `PATH`, set their paths in *settings*.
- **How often:** once when the tab opens, then every minute while it is open and the page is visible, one read at a
  time, less often after a failure. *refresh* reads now.
- **A build's jobs** (SymBuilder): a job whose input folder is a system's step folder (`…/<method>/<saccharide>/<sequence>/8.pull`)
  is shown as that system's, at that stage; one in `…/9.us/<n>` as its umbrella window n, which, when it failed, says
  to run `qq clear` in that folder and submit its script again (gmx-cypher runs neither). When a system's pull has ended, *go on* continues that system with its
  build plan as it is, only when you press it: it prepares what the plan has on after the pull (*go on: prepare the
  walkers*, *the umbrella windows*, or both). With neither on, there is no button: the job says its build plan has no
  stage after the pull.
- **scripts** (`#cluster/scripts`): the three profiles, each stage's (as set in settings), and the qq script a build
  writes for the first system planned, with its submit line.
- **What it never does:** kill a job, or run anything but those three commands; it submits only a build's scripts, and
  only with *submit them for me* on.

## Where files go

| What | Where |
|---|---|
| A job's outputs | `<trajectory folder>/<tool>/<stem>.xvg`, its other files, `<stem>.ndx`, `<stem>.run.json`, or another allowed folder you choose (not inside the vault) |
| Energy and AWH outputs | `<energy file's folder>/<tool>/` |
| Outputs of uploaded inputs | `~/.gmx-cypher/workspace/` |
| Uploads, group size checks | `~/.gmx-cypher/uploads/…`, `~/.gmx-cypher/checks/…` |
| Jobs (an event log each) | `~/.gmx-cypher/jobs/<id>.ndjson`; archived: `~/.gmx-cypher/jobs/archive/<id>.ndjson` |
| Recipes, settings | `~/.gmx-cypher/recipes/<name>.json`, `~/.gmx-cypher/config.json` |
| Build plans (SymBuilder) | `~/.gmx-cypher/builds/<name>.json` |
| A built system | `<base>/solutions/<method>/<saccharide>/<sequence>/`, the notebook's names, with its record `build.json` (every step with the SHA-256 of the files it read, every file written or replaced with its size and SHA-256) |
| The mdp files it was built with | `<system>/inputs/<name>`, each text once: one you edited since is `<name>_2`. A system built again from a kept copy reads its mdp file here |
| Its qq scripts | `<base>/scripts/<stage>/<method>_<stage>_<sequence>.sh` (an umbrella window's `<base>/scripts/us/<method>_us_<sequence>_<n>.sh`), kept if it exists, copied into the step's folder (a window's into `9.us/<n>/`); for another number of walkers than the one there names, `…_9walkers.sh` |
| Its umbrella windows | `<system>/9.us/<n>/` (`start.gro`, `9.us.mdp`, `9.us.tpr`, `9.us_mdout.mdp`, its qq script), n the window's own number |
| A stage a change replaced | its folder before (the solution builder's files) in `<system>/replaced/<stage>_<stamp>/`, and `build.json` as it was in `<system>/replaced/build_<stamp>.json`; yours to delete. An analysis's results stay where they were |
| A window rerun | its folder before in `<system>/9.us/replaced/<n>_<stamp>/`; yours to delete |
| A window taken out | its folder in `<system>/9.us/removed/<n>_<stamp>/`, until you put it back; yours to delete |
| A system rebuilt, a walker or window rebuilt | its old folder moved to `<base>/solutions/<method>/<saccharide>/failed/<sequence>_<stamp>/` with `FAILED.txt`; a walker's to `9.multiwalker/failed/<n>_<stamp>/`, a window's to `9.us/failed/<n>_<stamp>/` |
| Builds and their steps' logs | `~/.gmx-cypher/builds/runs/<id>.json`, `~/.gmx-cypher/builds/jobs/<id>.ndjson` |
| A build's summary | `<base>/logs/build_summary_<YYYYMMDD_HHMM>.log`, a new file each build (`_2` if the minute's is taken) |
| The overview's check report | `<base>/logs/check_<YYYYMMDD_HHMM>.log`, a new file each check (`_2` if the minute's is taken) |
| A sent result | `<vault>/<project folder>/_inbox/<name>` |
| A sent PMF, one *set* | `<vault>/<project folder>/_inbox/<group>_<column>_<sequence>_<method>/`: the PMF, WHAM's error and histograms, `mdp/`, and `set.json` (the Matrix's format, `matrix/docs/set-format.md` in the-matrix). It is `<name>.part/` until all of it is there; a send that stops leaves that folder, yours to delete |
| Its record's copy | `<vault>/gmx-cypher/records/<sha256 of the sent file>.run.json` |
| Saved compare views | `<vault>/gmx-cypher/projects/<project id>/views/<name>.json` |

The stem comes from the file-name template (`{analysis}_{trajectory}` by default, so `rdf_nvt`), made safe with the
Matrix's `safeFileName` and free for all of a job's files with its `uniqueName`: if `rdf_nvt.xvg` (or any of its files)
exists, the job is `rdf_nvt (2)`. gmx runs with `GMX_MAXBACKUP=99`, so a file that appears under one of its names during
the job is backed up by GROMACS and named in the record.

## The vault space

`<vault>/gmx-cypher/` is gmx-cypher's own folder in your vault, at its top, outside every project folder: the Matrix
reads only project folders and `.matrix/`, so it never sees it (proved with the Matrix's own code in the tests). It
holds `space.json` (what wrote it), a `README.md`, a **record copy** for each result sent (named by the sent file's
SHA-256; every path it names, the gmx, the command's arguments and option values included, relative to its allowed
folder or `~`, and its environment's names only, since a vault may be shared or put in Git; a WHAM record keeps each
window's number, centre and k), and the **saved compare
views** of each project. A send whose copy can't be kept still lands, and says why there is no copy. Every file there is created once and never changed or
deleted; a folder of that name that isn't gmx-cypher's (no `space.json`) is refused, in words.

With a project's `_inbox/` (refused when it is a link), that is all gmx-cypher ever writes in a vault. It never writes in `.matrix/` or anywhere
else in a project folder.

After a send, the dialog says what to do in the Matrix (open the project, *Vault → Check folder now*, then *Untracked
files → attach*) and links to the project.

## The record

`<stem>.run.json` is written when the job starts (`status: "running"`) and completed when it ends, by writing a new file
and renaming it over the first, so a reader never sees half a record. It holds everything needed to know and repeat the
job (`format: "gmx-cypher run"`, `version: 3`; versions 1 and 2 are read as RDF):

- `analysis`: the command; `runner`, `gmx` (path and version), `env` (the `GMX…` variables gmx ran with);
- `command`: working directory, program and arguments, exactly as run (no shell); `stdin`: the answers gmx read;
- `started`, `ended`, `status`, `exit`, `frames`, `log`;
- `inputs`: each file's path, size, modification time, and SHA-256 (trajectories only with `"hashTrajectories": true`
  in `config.json`, because hashing many GB is slow);
- `groups`: name, role, hue, the steps that built it, its atoms as ranges (`43-3239:4`), its count and `gmx select`'s;
- `options`: every option of the form with its value, its default, and whether it is the default;
- `outputs`: each file with its size and SHA-256; `problems`: anything that went against the rules;
- what gmx printed that the result shows (energy statistics, distances, H-bond donors and acceptors, AWH frames and its
  axis unit);
- `windows` (gmx wham): each window's run input and pull file with size, time and SHA-256, its centre and k as
  `gmx dump -s` read them, and `n`, its own number, for a built system's window;
- `recipe`: what *open in set-up* fills the steps with (a new job gets new names).

Which result a job is a rerun of is not in the record but in the job's own file (`again`), so it is known here only.

A job whose record says `running` when gmx-cypher starts again is marked *interrupted*; its record is not shown as
a result elsewhere.

## Safety

gmx-cypher can:
- read files inside the allowed folders, and read your Matrix vault through a reader whose every write throws;
- start `gmx` and the GROMACS tools it knows (never through a shell), in a trajectory's folder;
- in the cluster view: start `qq jobs -e`, `qq jobs -a` and `gmx-eta -a` on this machine, with fixed arguments, one
  at a time; `qq jobs -e` also right before a window's, a stage's or a failed system's folder is moved; and, only with *submit them for me* on,
  `qq submit -q <queue> <script>` for a build's cluster stages and a window you rerun or add;
- in SymBuilder: look up (stat) the files a build reads in the base folder, read an mdp or topology file there (at most
  256 kB, never through a link that leaves it), and read the connected project to say where results would land;
- in compare: read the records and files you add, as above; a free energy's as the *free energy* card reads them, with
  the same `gmx dump -s` in the same cases, and on an AWH or WHAM result once you ask for a correction.
  A file a record names is read only when it is a plain file inside the allowed folders;
- in results: look up (stat) the inputs that finished results name, inside the allowed folders only and at most 300 a
  second, with the `build.json` of the system they lie in; and read one whose time alone changed, to compare its SHA-256;
- in the overview: list folder and file names under the base folder's `solutions/` or another root inside the allowed
  folders (links followed only inside them), read each system's `build.json` and set-up's run records there (files of
  at most 4 MB); for *plan* and *what would change*, read the topology, mdp and structure files the system was built from
  and the end of its cluster stages' `.log`; and, for *check*, read the last 64 kB of each run's `.log` and start the configured `gmx dump -s` on each run input (never through a shell, four at
  a time, at most 2,000 in one check, one check at a time); and, for a *free energy* card, read a PMF's record and
  files, and start `gmx dump -s` on the run input that record names, when the record lacks its temperature or its
  coordinate's directions (one from before batch 7c) and that file still has the SHA-256 the record gives;
- *send to vault* of a PMF: start `gmx dump -s` on the run inputs of its windows or walkers, four at a time, when the
  dialog opens; with *send PMFs* and *send all methods*, only when each set is sent, but for a record that lacks its
  temperature or directions, which the table needs as the *free energy* card does;
- build: start the configured gmx (`pdb2gmx editconf trjconv solvate genion make_ndx grompp mdrun energy`) and the
  configured python with its two shipped scripts (`server/python/build_peptide.py`, PyMOL; `hmr.py`, gromologist),
  each argument from the build plan, never through a shell;
- write new files: a job's outputs, under names that are free; files in its own state folder; a result you send, into
  the project's `_inbox` (a PMF as a new folder there, renamed once, from `<name>.part` to `<name>`, when it is whole;
  no file of it but the xvg headers names your user, host or folders); its own vault space; a saved build plan in its state folder; and a system's folder, which a
  build creates (one that exists is left as it is), with every file in it new or written by that build, and its qq
  scripts in `<base>/scripts/`, created only where none is; a build that continues puts no run input, start
  frame or mdp file into a folder that holds a cluster job's files, or whose job waited or ran when the cluster tab last
  read qq: it stops before its first step; the overview's check writes only its report,
  `<base>/logs/check_*.log`, under a name that is free. Retrying **moves** a folder a build created to `failed/`,
  as does rebuilding a walker or an umbrella window that failed to prepare; nothing is deleted;
- move one umbrella window's folder, when you press for it, inside its system's `9.us/`: to `replaced/` (*rerun*), to
  `removed/` (*take it out*) and back (*put back*). Only a folder gmx-cypher made, never through a link, never while its
  job waits or runs, and never into a folder that exists. Files a run left are moved with their run input, never
  changed;
- move the stages a change replaces, on the second press of *change it here*, inside the system's folder to
  `replaced/`, under the same rules. If a move fails, or gmx-cypher is stopped between two, every file goes back.

It cannot, by design:
- overwrite or delete any of your files (new names are created exclusively; archive moves a job's file without copying
  or replacing anything);
- be reached from another computer, or used by another page in your browser (127.0.0.1 only; every request needs the
  token and a local Host; a request from a page must come from this very address; every POST must be JSON);
- run anything but the commands above, kill a cluster job, submit one unless you turn that on, or send free text from
  the page to a shell;
- reach the network beyond serving its own page.

*cancel* stops the whole process group of a job (SIGTERM, then SIGKILL after 5 s); stopping gmx-cypher cancels its
running jobs first.

## Development

```sh
npm run dev        # server and page with hot reload
npm test           # checks that ../matrix is the Matrix of the-matrix, unchanged, then the tests (fake gmx)
npm run lint
npm run build
npm run e2e        # the browser tests (Playwright, Chromium): smoke, compare, the cluster tab, a build, the umbrella windows to their PMF
GMX=/path/to/gmx npx vitest run   # also the tests that need a real gmx
```

`test/fake-gmx.mjs` answers like GROMACS 2025.4, with its real text and outputs (`test/fixtures/README.md` says where
each came from). The decisions are in [`docs/decisions.md`](docs/decisions.md), the roadmap in
[`docs/roadmap.md`](docs/roadmap.md), and each batch's plan and report in `docs/` (batch 3:
[`docs/batch-3.md`](docs/batch-3.md), [`docs/batch-3-phase0.md`](docs/batch-3-phase0.md),
[`docs/batch-3-report.md`](docs/batch-3-report.md)).

## The Matrix (`../matrix`)

gmx-cypher lives in [the-matrix](https://github.com/Kikoun18/the-matrix) as the `cypher/` submodule, and the Matrix is
that repository's own `matrix/` folder, beside it: imports such as `../../matrix/src/lib/seq` reach it. the-matrix's
commit pins gmx-cypher and holds the Matrix it is tested with. gmx-cypher takes the vault format, the file parsers, the
batch planner, the figure exports and the export preferences from its code, and never changes it. `npm test` fails when
gmx-cypher is not checked out inside the-matrix or `matrix/` has uncommitted changes (`scripts/matrix-pinned.mjs`).
gmx-cypher needs no `npm install` in `matrix/`.

To use a newer Matrix, on purpose:

```sh
cd the-matrix
git pull                        # or commit the change in matrix/
cd cypher && npm test           # the tests say whether gmx-cypher still agrees with it
cd .. && git add cypher && git commit   # pins this gmx-cypher with that Matrix: the commit is the decision
```

The Matrix was called PMF Sequences, and lived in this repository's `app/` folder, until October 2026. The documents in
`docs/` are the record of the work done then: they keep the old name, the `app/` paths and the numbers (T…, R…) of their
time. What the Matrix *stores* keeps its old name too (a vault's manifest says `"app": "pmf-sequences"`).

Until gmx-cypher moved into the-matrix (October 2026), this code was in a `runner/` folder of this repository, beside
a `matrix/` submodule of its own; the documents in `docs/` keep those `runner/…` and `matrix/…` paths.
