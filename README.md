# Rouge Racer

*Big hair. Bigger slides.*

A browser arcade drift racer set in a world where 80s pop bands settle the headline slot on the track. Twelve drivers to
pick from, eight rivals, four venues, each also in reverse, at night and the long way round, and a clock that only checkpoints can feed.
Race anywhere in Free Race, chase a ghost in Time Attack, or take one driver on the Glamour Prix tour: twelve stops, points, a rival, three encores, and Misfires who cheat.
Between its legs SYNTHIA directs a Music Video, and you drive to the beat.

![Razz off the back of the grid on Neon Boardwalk, with Kit alongside and the pack ahead](docs/screens/field.png)

![Tonight's line-up: Velour and the Metronome on the turntable, next to the rest of the Zingers](docs/screens/select.png)

## The venues

| | |
|---|---|
| ![Neon Boardwalk](docs/screens/boardwalk.png) **Neon Boardwalk**: seaside sweepers, a pier with a road through it, and a hill to fall off | ![Galleria Loop](docs/screens/galleria-atrium.png) **Galleria Loop**: in one door of the mall, round the fountain, and over the roof of the car park |
| ![Laser Peak](docs/screens/laser-peak.png) **Laser Peak**: up through the pines, over the top under the lasers, and down to the ice | ![Backlot Boulevard](docs/screens/backlot.png) **Backlot Boulevard**: a studio lot at dawn, with a road through four sets |

![The tour poster](docs/screens/venue.png)

## The tour

| | |
|---|---|
| ![Between stops: the map, the standings, and Kit to beat](docs/screens/tour-hub.png) Twelve dates on the map, the standings, and somebody to beat | ![Rex and SYNTHIA backstage](docs/screens/tour-story.png) Backstage before every stop, Rex is on to something. Or not |
| ![The standings after a race](docs/screens/tour-standings.png) What a race did to the table | ![The end of a tour](docs/screens/tour-ending.png) An ending for every band, and for every way it can go |

| | |
|---|---|
| ![Soft Focus](docs/screens/video.png) **Soft Focus**: three lanes through a pink evening full of keytars | ![Rewind Me](docs/screens/video-rewind.png) **Rewind Me**: five lanes, after midnight, with tape everywhere |

## The Misfires cheat

| | |
|---|---|
| ![Moxie's loophole](docs/screens/trick-loophole.png) Moxie has found a **loophole**. It is wide enough for two, if you are quick | ![Cortina's jammer](docs/screens/trick-feedback.png) Cortina's **feedback** gets into SYNTHIA's instruments. Do not sit behind her |
| ![Two bunches of flowers land in front of Velour](docs/screens/trick-bouquet.png) A Zinger never cheats. A Zinger sends **flowers**, to both sides | ![Derek Payola has a word with a steward](docs/screens/trick-inquiry.png) The last race of a tour, and somebody is looking into you being first. **Slide it off** |

## Against a ghost

| | |
|---|---|
| ![A hologram of a car next to Glim in a hairpin, and the time to it](docs/screens/ghost.png) **Time Attack**: nobody on the road but you and a hologram of a race. The staff have left three at every venue, from a rookie to an ace; the rest are your own best, or what a friend has sent you, as text | ![A Comet sideways past the hotels, seen from beside the road](docs/screens/replay.png) **Replays**: any race once more, the way television would have it |

Rex and SYNTHIA also talk now, and a caption stays until it has been said. Neither of them is a recording. They keep to the highlights of a race, unless you ask for all of it, or for none.

## On a phone, and to suit you

| | |
|---|---|
| ![Neon Boardwalk on a phone, with pads for both thumbs](docs/screens/touch.png) Pads for two thumbs, or drag to steer, or tilt. Put it on your home screen and it runs without the browser | ![The options, with a corner of a race that shows what they do](docs/screens/options.png) Everything can be turned down, turned up, made bigger, made calmer or moved to another key |

## Play

```
pnpm install
pnpm dev
```

| | Keyboard | Gamepad |
|---|---|---|
| Steer, choose from the title, a driver or a venue, turn the page (tour results) | ← → or A D | Left stick or D-pad |
| Throttle | ↑ or W | RT or A |
| Brake / reverse | ↓ or S | LT or X |
| Showtime | Space | B |
| Change up / down (manual only) | E / Q | RB / LB |
| Dirty trick as a Misfire, SYNTHIA's Encore as a Lumigram, the Bouquet as a Zinger (in a race with tricks) | F | Y |
| Pause | Esc or P | Start |
| Start / continue | Enter or Space | A |
| Retry (results, pause; on tour it takes an encore, from the first checkpoint on), give up the tour (hub, twice) | R | Y |
| Back (driver select, venue, hub, results, pause) | Backspace | View |
| Next venue (results), tour difficulty (driver select), skip the story (tour), or how much of it there is (hub) | N | X |
| Automatic or manual gearbox (driver select), dirty tricks (venue), ghosts (venue, in Time Attack) | T | Y |
| Livery (driver select), variant (venue screen) | ↑ ↓ or W S | Left stick or D-pad |
| Options (title, pause) | O | On the menu |
| Next camera (race, replay), watch the race again (results) | C | Press the right stick |
| Sound on/off | M | On the pause menu |

These are what the keys and buttons start as. Every one of them can be changed under Options, Controls, and what the screens tell you to press changes with
them. On the title and the pause screen the arrows go along the menu; Tab goes through everything there is on any screen, and Enter presses it.

**Touch:** the controls appear when you touch the screen, and go when you touch a key or a pad. There are pads for steering, gas, brake and Showtime, and when they are
of use for the gears and your trick. Under Options, Driving there are two more layouts, in which the gas looks after itself: drag a thumb to steer, or tilt the phone. **Tap the brake and
steer to drift.** Held upright it works too, but there is more to see sideways.

The first race tells you what to press when. All of it on one page is under Options, Game, How to play.

**To drift:** lift off the throttle (or tap the brake), steer into the corner, then get back on the throttle. Steer more
for more angle, let go to straighten up. Drifting fills the Glam Meter; when it is full, Showtime is a three-second boost.

**Time Attack:** pick a driver and a venue, and who to race against under GHOST. There is a rookie to begin with; beat the staff and somebody quicker turns up. It has records of its own, apart from those of Free Race. COPY CODE there puts a ghost on the clipboard, a few thousand letters of it, to send to
somebody who pastes it into the same box and presses TAKE IN. Best times set with help from the options are marked (H), like the (M) for a manual, and the best without help is kept as well.

**Options:** volumes for the music, the effects and the MCs, and whether those talk; how much they say about a race: highlights, full or off; reduced flashing and reduced motion; three cameras; how much detail there is to draw, which looks after itself unless you say otherwise; caption size and background; high contrast; shapes
for colours; km/h or mph; help with the steering, automatic gas, the gearbox; the keys; how much story there is; and a way to forget every record. The first visit starts
with what your browser says you prefer. What each does is in the [design document](docs/GDD.md), §5.4.

**Music Videos:** tap left or right to be in the lane of the next gate by the beat, and hold the wheel into a bend for as long as it lasts. If the music
and the picture seem apart, with wireless headphones say, pause and set the timing, there or in the options.

**Dirty tricks:** the Misfires cheat on tour, and in Free Race if you let them. There is always a warning, and a way out: dodging fills the Glam Meter.

**Encores:** three to a tour. Each is another go at a race you ran out of time in, started over, or left in the middle. An S in a Music Video, on the first take, gives one back.

**Manual gearbox:** change when the HUD lights up a shift key and you are about 1% quicker than the automatic. Changing down
while steering, throttle and all, also starts a drift.

Some browsers do not accept a gamepad button as permission to play sound. If it is silent, click once or press a key.

## Develop

| | |
|---|---|
| `pnpm check` | Typecheck, unit tests and build. Must pass before a PR. |
| `pnpm playtest` | Bots race the real simulation in Node and report laps, clock margins, drifts and wall hits. `--seeds 30` for a spread, `--trace` for speed along the lap, `--rivals` for the full field instead of solo; with `--seeds` that adds the spread of finishing places and how each rival did. `--as razz` puts the bots in another driver's car. |
| `pnpm playtest cars` | The good bot in each of the twelve cars: ratings, lap times, wall hits. Takes `--seeds N`, and `--rivals` for how it places in the field. |
| `pnpm playtest gears` | Automatic against manual in each car, and against never changing gear. Takes `--seeds N`. The two above take `--manual`. |
| `pnpm playtest tour` | Whole tours with each bot at each difficulty, on every core: final places, encores, points gap, how each leg and stop went, tricks hit and dodged, grades in the Music Videos. `--seeds N`, `--from N`, `--json file`, `--as id,id`, `--difficulty openingAct\|headliner\|legend`. |
| `pnpm playtest tricks` | What each dirty trick costs, alone on the road, and what they do to a race at each level. `--seeds N`, `--as id,id`, `--costs` or `--races` for half of it. |
| `pnpm playtest field` | Races the AI drivers against each other and reports lap times, contacts and stuck cars. `--seeds N` shuffles the grid. |
| `pnpm balance` | How often the good bot wins in each of the twelve cars at every venue and variant, on every core. `--seeds 100` for numbers worth believing, `--venue` and `--variant` for less of it, `clean`, `grip` or `sloppy` for the bot. `--difficulty headliner --leg 2` has the rivals as they are at that point of a tour. `--tune` works out how far up the road the rivals should be for each car, for a new or changed layout. |
| `pnpm ghosts` | Records the staff's ghosts for Time Attack again, three for each layout, on every core; `--tier rookie`, `staff` or `ace` for only that one. Needed whenever `SIM_VERSION` goes up, or a layout changes. `--check --seeds N` has the bots race against those there are. |
| `pnpm e2e [dir]` | A bot plays the built game in headless Chrome, title to results and back, in three races as three drivers, one of them in reverse, then a race at each of the other venues, the start of a tour, a Music Video, the end of a tour, and one whole tour of twelve races at six times the speed. Also the options, a key and a button moved, a race by touch, and Time Attack with its replay and codes. Takes about forty-five minutes and saves screenshots; `--venue` for just one venue takes twenty, `--tour` for only the whole tour eight, `--comfort` for only the options and touch five, `--ghosts` for only Time Attack three, `--trouble` for a lost graphics card, blocked storage and the like one. `BROWSER=firefox` or `webkit` for Playwright's builds of those. |
| `node scripts/comfort.mjs [dir]` | Lays out every screen and the race on phones and a tablet, both ways up, and fails if the touch controls, the HUD and the captions run into each other or something is too small to tap; puts the same moments with each accessibility option side by side; checks that captions of any size never hide the car or the road ahead; and measures that nothing flashes with reduced flashing, at every venue, by night, and in the Music Videos. `--touch`, `--captions`, `--modes` or `--flash` for one of the four. |
| `node scripts/video.mjs [dir]` | A bot plays both Music Videos in headless Chrome: screenshots, the grade, and how far the picture was from the clock of the sound card. `--bot keen\|sloppy\|idle`, `--size`, `--calm`, `--no-sound`. |
| `node scripts/tour-text.mjs` | Everything there is to read in a whole tour, in order, played by a bot. `--as id`, `--bot`, `--difficulty`, `--seed N`. |
| `node scripts/commentary.mjs` | How much of a race the MCs talk, for how long without a pause, and what became of everything there was to call, from bot races at every venue. `--full` or `--off` for the other settings, `--tricks`, `--read` with the voices off, `--seeds N`, `--from N`, `--as id,id`, `--cells` for every driver at every venue. |
| `pnpm shot` | One screenshot of a chosen moment; see `scripts/shot.mjs`. |
| `node scripts/trick-screens.mjs <dir> [WxH]` | Each dirty trick as it comes up in a race: warning, active, hit and dodged. `--as id --own` for the player's own, `--calm` with reduced flashing. |
| `node scripts/ghost-screens.mjs <dir> [WxH]` | Time Attack and its ghosts at several moments of a race, and every camera of a replay; `--replay` for one of a race in the full field. `--calm`, `--shapes`, `--as id`. |
| `node scripts/venue-screens.mjs [dir]` | Lays out the title, the venue screen, the results and every screen of the tour in fifteen window sizes, with a cast of twelve, and fails if anything overlaps, leaves the window or does not fit its box. `--tour` for only the tour. |
| `pnpm map` | ASCII map, corner list and validation for a track. |
| `pnpm worlds` | Builds every venue in one renderer: time to build, draw calls and triangles at the heaviest view, and a check that switching leaks nothing. `GPU=1` draws on the real graphics card and times a frame. |
| `pnpm perf` | How long everything takes, at every venue: putting it up, a frame on a flight round the lap and in a whole race of nine, a step of the simulation, the longest task on a change of venue in the built game; and what is left in memory after ten changes of venue and after each race. Fails over the budget (`scripts/budgets.json`). `GPU=1` for the real graphics card: without it, times only compare with others from the same machine. `--quality low`, `--all` for every variant, `--repeat n`, `--root dir` to measure another checkout with it. |
| `node scripts/audio-check.mjs [wavDir]` | Renders every sound offline and checks levels, and that each volume moves what it says. Give it a folder to get WAVs to listen to, `--song id` to play everything over another song, and `--only voice` for only what begins like that. |

`playtest`, `map`, `shot` and `e2e` take `--venue <id>` and `--variant standard|reverse|night|extended`; without them they are at Neon
Boardwalk, standard.

The browser scripts need Google Chrome installed.

- [Game design document](docs/GDD.md)
- [Roadmap](docs/ROADMAP.md)
- [What needs a human to try](https://github.com/mattmorganpdx/rougeRacer/issues/78)
