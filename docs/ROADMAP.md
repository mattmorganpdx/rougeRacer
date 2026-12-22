# Roadmap

Work is tracked as GitHub issues, grouped by milestone. This file is the map;
the issue tracker is the source of truth for status.

## M0 — Walking skeleton ✅

Repo, design doc, toolchain, and a thin end-to-end slice: a box drives round a
placeholder loop with lap counting. Every module exists with its public
contract so later work can proceed in parallel.

## M1 — MLP: one car, one track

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

## M2 — Rivals

AI opponents on a racing line with rubber-banding; grid start; positions;
car-to-car contact; the Misfires as named rivals with MC call-outs.

## M3 — The bands

Character/car select; all Lumigrams and Misfires cars with distinct stats and
models; liveries; per-driver MC lines; manual transmission option.

## M4 — More road

Three more circuits plus reverse/night/extended variants; track select;
per-track music.

## M5 — Tour mode

Career structure across tour stops; Misfires dirty tricks (Gearweasel
gadgets); unlocks; Music Video bonus stages; the Zingers.

## M6 — Polish & reach

Touch controls, options menu, accessibility (reduced flashing, caption size,
remapping), ghost replays, voiced MCs, performance pass.
