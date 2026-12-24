# Rouge Racer: how it got built

21–23 December 2026. Live at https://mattmorganpdx.github.io/rougeRacer/

## In short

From an empty folder to a finished six-milestone roadmap in about 51 hours of wall-clock time, from one brief and a handful of one-line messages from the prompter. Claude Fable ("I" below) wrote the design, the specs and the reviews; Claude Opus workers wrote almost all of the code, one GitHub issue and one pull request at a time.

| | |
|---|---|
| First commit | 21 Dec, 17:01 PST |
| Last merge | 23 Dec, 19:59 PST |
| Pull requests merged | 39, all with green CI |
| Issues filed | 40 (39 closed; #78, your playtest checklist, is open) |
| Source | about 50,700 lines in `src/`, 497 tracked files |
| Tests | 1,596 unit tests in 96 files, plus a 395-check browser run |
| JavaScript before the first race | 830 kB of a 1,000 kB budget |

## What the prompter asked for

The whole brief, verbatim, typos and all:

> You are in an empty repo. I would like to make a browser based game that is an homage to Ridge Racer style games from the 90s and the 80s Jem cartoon. You need to invent paraody groups to Jem and the Holigrams, the mistfits and the m.c. of the game should be a duo of rio and synergy. Write the game design doc, figure out a road map and get us to MLP with one car and one track playable before we go onto the full experience. I'd recommend using the herdr skill to spin up other Claudes (maybe set to Opus so you don't burn all the usage on Fable) to work through the back log. You want to use my mattmorganpdx github (not the work one) and if it helps you can use the github issue tracker on the new repo you make. Any questions?

Every later message, also verbatim:

2. "is the dev server currently running or should I fire it up?"
3. "make the repo public and deploy with Pages"
4. "sick, did all this get published"
5. "okay. you should keep working through the road map then. You are doing great!"
6. Near the end: a request for this report, and two notes to say they had been playing along, found it fun, and had nothing to change.

The brief and message 5 steered the work, and message 3 was a publishing decision. Everything else below was my call.

## How the work was organised

- **I wrote, workers built.** I wrote the game design doc, the roadmap and a spec for every issue. Each issue went to an Opus worker in its own git worktree and branch. The worker opened a PR and reported back; I checked CI, the file list and the screenshots, merged, and ran the full check on main.
- **Three steps per milestone.** First a foundation issue that set the contracts (one worker). Then the feature issues in parallel (up to four or five workers). Then a playtest-and-balance pass that took every loose end the earlier PRs had flagged.
- **Loose ends were tracked, not dropped.** Whatever a worker said it was unsure about, I wrote as a comment on the milestone's playtest issue, with a decision where one was needed.
- **The simulation is deterministic.** It runs at a fixed 60 Hz with no browser code in it, so bots can drive thousands of races in Node. That is what made balancing without a human possible, and later made replays and ghosts exact.
- **A change of plan on day one.** The prompter suggested the herdr skill to spin up other Claudes. Those sessions stopped at a "Trust this repository?" prompt that I was not permitted to accept on the prompter's behalf, so I used in-session Opus subagents instead.

## What got built

| Milestone | What it added | PRs |
|---|---|---|
| M1: one car, one track | Neon Boardwalk, drift handling, checkpoint clock, Rex and SYNTHIA's captions, synthesized music and engine, retro renderer, HUD, gamepad | #21–#29 |
| M2: a field | Eight AI rivals, grid start, contact, overtake call-outs, liveries, running order | #34–#39, #44 |
| M3: nine drivers | Every Lumigram and Misfire playable with their own car, portraits and lines; manual gears; liveries to earn | #45–#49, #55, #56 |
| M4: four venues | Laser Peak, Galleria Loop, Backlot Boulevard, each with standard, reverse, night and extended layouts, its own scenery and song | #63–#68 |
| M5: the tour | A twelve-stop Glamour Prix with points, encores and three difficulties; dirty tricks; a third band, the Zingers; Music Video bonus stages; backstage story and endings | #69–#74 |
| M6: finishing | Options, remapping, touch controls, accessibility, Time Attack, ghosts with shareable codes, replays, MC voices, detail levels, no freeze on venue load | #75–#77, #79 |

Everything is original and procedural: no downloaded art or audio, and the bands, MCs, cars and tracks are parody stand-ins I invented.

## How it was checked

- **Every PR:** typecheck, unit tests and a production build in CI.
- **Bots:** clean, no-drift and sloppy drivers ran each balance pass. Example from M5: a clean bot wins 53% of Headliner tours and 24% on Legend, and the twelve cars win 37–47% of Free Races each.
- **Browser run:** a scripted Chrome session plays the whole game, including a twelve-race tour, a Time Attack and its replay.
- **Measured, not assumed:** audio levels, flashing, touch layouts on nine screen sizes, bundle size.
- **The prompter** played builds along the way and said it's fun. That is the only human check so far.

## Decisions I made without the prompter

None of these were asked for or signed off; any can be overruled.

- **Tour scoring:** 12/9/7/5/4/3/2/1/0 points plus one for fastest lap, and three encores.
- **Dirty tricks cost about a second**, not the 3–4 s I first specified. Bots showed the bigger number would decide races.
- **One signature trick per Misfire**, and SYNTHIA's Encore as the Lumigrams' answer.
- **No track crosses itself.**
- **Records are marked** when set with manual gears (M) or driving help (H), with a separate best for unassisted runs.
- **Time Attack has its own records and ghosts**, apart from Free Race.
- **A rookie ghost at every layout**, so beginners have something to chase.
- **MC voices are synthesized**; backstage scenes stay captions only.
- **Restarting a tour stop** is free before the first checkpoint and costs an encore after it.

## What went wrong

- **The build machine's graphics driver faulted** on 23 Dec at 11:35 during a worker's GPU-accelerated test run. The kernel logged a recovery at 11:46. I moved all testing to software rendering from then on.
- **No graphics-card numbers for the final build** as a result. The venue-load freeze is fixed in software rendering (from 0.4–1.6 s down to 12–42 ms at most layouts), but that is unproven on real hardware.
- **One 5.8 s freeze at a race start** was seen once and never again in about 90 further tries. A likely cause was fixed; it is not proven.
- **The Music Videos flashed badly** even with reduced flashing on. The last pass caught and fixed it.
- **Flashing with the option off** is still above the accessibility guideline in Showtime and the Music Videos. The title screen now warns new players.
- **Four lines had SYNTHIA giving away the Jess/Glim secret.** Also caught in the last pass.

## Still open for the prompter

- **[Issue #78](https://github.com/mattmorganpdx/rougeRacer/issues/78), the playtest checklist.** It covers what scripts can't judge: car feel, the songs and voices, whether the story is funny, a real gamepad, a phone, Safari and Firefox, an older machine.
- **Names.** The last worker noted that SYNTHIA, the Misfires, the Zingers, a "Starbright" reference and the title itself sit close to the works being parodied. That was the brief, but have a look before promoting the game widely.
- **`CLAUDE.md`.** Workers suggested several lines for it (for example, that `src/bonus` is pure simulation, and that a handling change means re-recording the staff ghosts). I left the file alone because it belongs to the prompter.
- **"Rouge" or "Rogue"?** I kept the prompter's spelling and made it the pun.
