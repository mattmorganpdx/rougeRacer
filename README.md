# Rouge Racer

*Big hair. Bigger slides.*

A browser arcade drift racer set in a world where 80s pop bands settle the headline slot on the track. Nine drivers to
pick from, eight rivals, one venue so far, by day, at night and in reverse, three laps, and a clock that only checkpoints can feed.

![Razz off the back of the grid on Neon Boardwalk, with Kit alongside and the pack ahead](docs/screens/field.png)

![Tonight's line-up: Cortina and the Duchess on the turntable, in the Crown Jewels livery](docs/screens/select.png)

## Play

```
pnpm install
pnpm dev
```

| | Keyboard | Gamepad |
|---|---|---|
| Steer, choose a driver or venue | ← → or A D | Left stick or D-pad |
| Throttle | ↑ or W | RT or A |
| Brake / reverse | ↓ or S | LT or X |
| Showtime | Space | B |
| Change up / down (manual only) | E / Q | RB / LB |
| Pause | Esc or P | Start |
| Start / continue | Enter or Space | A |
| Retry (results, pause) | R | Y |
| Back (driver select, venue, results, pause) | Backspace | View |
| Automatic or manual gearbox (driver select) | T | Y |
| Livery (driver select), variant (venue screen) | ↑ ↓ or W S | Left stick or D-pad |
| Sound on/off | M | |

**To drift:** lift off the throttle (or tap the brake), steer into the corner, then get back on the throttle. Steer more
for more angle, let go to straighten up. Drifting fills the Glam Meter; when it is full, Showtime is a three-second boost.

**Manual gearbox:** change when the HUD lights up a shift key and you are about 1% quicker than the automatic. Changing down
while steering, throttle and all, also starts a drift.

Some browsers do not accept a gamepad button as permission to play sound. If it is silent, click once or press a key.

## Develop

| | |
|---|---|
| `pnpm check` | Typecheck, unit tests and build. Must pass before a PR. |
| `pnpm playtest` | Bots race the real simulation in Node and report laps, clock margins, drifts and wall hits. `--seeds 30` for a spread, `--trace` for speed along the lap, `--rivals` for the full field instead of solo; with `--seeds` that adds the spread of finishing places and how each rival did. `--as razz` puts the bots in another driver's car. |
| `pnpm playtest cars` | The good bot in each of the nine cars: ratings, lap times, wall hits. Takes `--seeds N`, and `--rivals` for how it places in the field. |
| `pnpm playtest gears` | Automatic against manual in each car, and against never changing gear. Takes `--seeds N`. The two above take `--manual`. |
| `pnpm playtest field` | Races the AI drivers against each other and reports lap times, contacts and stuck cars. `--seeds N` shuffles the grid. |
| `pnpm e2e [dir]` | A bot plays the built game in headless Chrome, title to results and back, in three races as three drivers, one of them in reverse. Takes about nine minutes and saves screenshots. |
| `pnpm shot` | One screenshot of a chosen moment; see `scripts/shot.mjs`. |
| `pnpm map` | ASCII map, corner list and validation for a track. |
| `pnpm worlds` | Builds every venue in one renderer: time to build, draw calls and triangles at the heaviest view, and a check that switching leaks nothing. |
| `node scripts/audio-check.mjs [wavDir]` | Renders every sound offline and checks levels. Give it a folder to get WAVs to listen to, and `--song id` to play everything over another song. |

`playtest`, `map`, `shot` and `e2e` take `--venue <id>` and `--variant standard|reverse|night|extended`; without them they are at Neon
Boardwalk, standard.

The browser scripts need Google Chrome installed.

- [Game design document](docs/GDD.md)
- [Roadmap](docs/ROADMAP.md)
