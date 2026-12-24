# Roadmap

Work is tracked as GitHub issues, grouped by milestone. This file is the map;
the issue tracker is the source of truth for status.

## M0 — Walking skeleton ✅

Repo, design doc, toolchain, and a thin end-to-end slice: a box drives round a
placeholder loop with lap counting. Every module exists with its public
contract so later work can proceed in parallel.

## M1 — MLP: one car, one track ✅

Goal: the experience in GDD §7. Each item is one issue, owned by one module.

| Issue | Module | Summary |
|---|---|---|
| Drift handling | `car/` | Full arcade physics: drift state machine, Glam Meter, Showtime boost, wall response |
| Neon Boardwalk | `track/` | Real track layout with elevation, banking, tunnel/zone tags, checkpoints; projection hardening |
| Retro renderer | `render/` | Low-res pipeline, road/kerb/wall meshes, sunset sky, scenery, the Comet model, chase cam, drift/Showtime FX |
| Race rules | `race/` + `core/` | Game state machine, countdown, checkpoint clock, lap timing, best times, pause |
| Screens & HUD | `ui/` | Title, HUD (speed, lap, clock, glam meter), results, pause |
| Audio | `audio/` | Engine + tyre synth, procedural synth-pop with chorus layer, UI blips |
| Rex & SYNTHIA | `mc/` | Line bank, caption director with priorities/cooldowns, portrait cards |
| Input | `core/` | Gamepad support, input smoothing, rebind-ready mapping |
| CI & deploy | infra | GitHub Actions: typecheck, test, build; static deploy |
| MLP playtest pass | all | Integration tuning: handling numbers, clock balance, camera, bug sweep |

## M2 — Rivals ✅

Eight named rivals to race: the Misfires and the rest of the Lumigrams, in
recoloured Comets until M3.

The field lands first, because everything else is written against its contracts:
the roster (`race/roster.ts`), racers, grid and ranking (`race/racers.ts`), the
driver interface with a stub behind it (`ai/`), car-to-car contact
(`car/contact.ts`) and the `position`, `contact` and `racerFinish` events. The
rest can then go in parallel:

| Work | Module | Summary |
|---|---|---|
| Rival AI | `ai/` | Replaces the stub: racing line, drifting, overtaking, personalities, rubber-banding |
| Rival visuals | `render/` | Effects, brake lamps and Showtime for every car; telling them apart at a distance |
| Standings & map | `ui/` | Gaps, full classification on the results, track map |
| Call-outs | `mc/` | Rex & SYNTHIA on passes, contact and the finishing order, by name |
| Rival audio | `audio/` | Engines going by, contact, place gained and lost |
| M2 playtest pass | all | Field balance, clock, first corner, contact blame, presentation in a pack |

## M3 — The bands ✅

Every band member playable, each with a car of their own.

Driver select lands first (#14), because the rest is written against its
contracts: the `select` phase and `Game.selectDriver`, `DriverDef.car` with its
ratings, the nine specs (`car/specs.ts`), the model registry
(`render/car-models.ts`), `PLAYER_LINES` (`mc/lines.ts`) and the
`driverSelected` event. Then, in parallel:

| Issue | Module | Summary |
|---|---|---|
| #14 Driver select | `core/`, `race/`, `car/` | The flow, nine cars with real stats, the remembered pick, a plain select screen |
| #40 Car models | `render/` | A body for each car; the select-screen showcase |
| #41 Select screen | `ui/` | The real select screen, portraits, per-driver HUD |
| #42 Commentary | `mc/` | Rex's bias and lines for every driver as the player |
| #15 Transmission and liveries | `car/`, `core/` | Manual gearbox option; unlockable liveries |
| #43 M3 playtest pass | all | Balance of the nine cars, field balance for each |

## M4 — More road ✅

Three more circuits, reverse/night/extended variants, a venue screen and a song
for each venue.

The foundation lands first (#16), because the rest is written against its
contracts: the tour and its variants (`track/tracks/`, `track/variants.ts`), the
theme registry (`render/themes/`), the song registry (`audio/songs/`), the venue
lines (`mc/venues/`), the `venue` phase and `Game.selectVenue`, and the
`venueSelected` event. Then, in parallel:

| Issue | Module | Summary |
|---|---|---|
| #16 Multi-venue foundation | all | Registries, reverse and night, the flow, a plain venue screen, dev tools that take a venue |
| #50 Galleria Loop | `track/`, `render/themes/`, `audio/songs/`, `mc/venues/` | The mall and its car park |
| #51 Laser Peak | the same | The mountain |
| #52 Backlot Boulevard | the same | The studio lot |
| #53 Venue screen | `ui/` | The tour poster; tour progress |
| #54 M4 playtest pass | all | Four venues as a tour: balance of every car everywhere, extended Neon Boardwalk, venues loaded one by one |

## M5 — Tour mode ✅

Career structure across tour stops; Misfires dirty tricks (Gearweasel
gadgets); unlocks; Music Video bonus stages; the Zingers.

The foundation lands first (#17), because the rest is written against its
contracts: the tour (`race/tour.ts`, `race/glamour-prix.ts`), the trick registry
(`race/tricks/`, with `render/tricks/` and `mc/tricks/`), the bonus stage seam
(`bonus/`), the unlock table (`race/unlocks.ts`), a cast that can outnumber the
grid (`race/drivers/`), the `tour` and `bonus` phases and the tour events. Then,
in parallel:

| Issue | Module | Summary |
|---|---|---|
| #17 Tour foundation | all | Tour structure, points, save, the trick contract and one trick, unlocks, plain screens |
| #18 Music Video | `bonus/`, `render/`, `audio/`, `ui/`, `mc/` | The bonus stages between legs: drive to the beat |
| #57 Dirty tricks | `race/tricks/`, `ai/`, `render/tricks/`, `audio/`, `mc/tricks/` | A signature gadget for each Misfire |
| #58 The Zingers | `race/drivers/`, `car/`, `render/cars/`, `ui/`, `mc/` | A third band: three drivers, three cars, a song |
| #59 Tour screens and story | `ui/`, `mc/`, `audio/` | The real hub, interstitials and endings |
| #60 M5 playtest pass | all | Balance of whole tours, the ramp, the tricks and the twelve cars; what an encore is for; save robustness; more of the game fetched later |

## M6 — Polish & reach ✅

Touch controls, options menu, accessibility (reduced flashing, caption size,
remapping), ghost replays, voiced MCs, performance pass.

The foundation lands first (#19), because the rest reads its contracts: `Options` and the `optionsChanged` event
(`core/options.ts`, `ui/option-rows.ts`), the controls as data (`core/bindings.ts`), three devices behind one `Input`
(`core/input.ts`, `core/touch.ts`), and what is between them and the car (`core/assist.ts`, `Racer.input`). Then #20 and #61 in parallel, and #62 last:

| Issue | Module | Summary |
|---|---|---|
| #19 Options, remapping, touch, accessibility ✅ | `core/`, `ui/`, small reads elsewhere | The options and their screen, every key and button movable, touch controls, help with driving, installable |
| #20 Ghosts and voices ✅ | `race/ghost/`, `core/`, `render/`, `ui/`, `audio/voices/`, `mc/` | Time Attack against a ghost, codes to share one, replays with TV cameras, synthesized MC voices, records marked for help |
| #61 Performance ✅ | `render/`, build | `pnpm perf` and the budgets, levels of detail, venues built in slices, a tenth less to download, living through a lost graphics card and blocked storage |
| #62 Final polish ✅ | any | Every screen in every mode, Time Attack with records and rookies of its own, how to play, credits, a first race that explains itself, the text read through, the checklist for a human |

## What is left

Nothing on the roadmap. What no script can tell is in #78, the human playtest checklist: how the driving feels, the songs and the voices by ear, whether the story
is funny, real gamepads, phones and screen readers, Safari and Firefox as people have them, and frame rates on real graphics cards and old machines.
