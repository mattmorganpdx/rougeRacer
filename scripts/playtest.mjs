// Race the bots in Node, far faster than real time: `pnpm playtest [profile...] [--trace] [--seeds N] [--rivals]`
// profiles: clean, grip, sloppy (default: all). --trace prints speed along the lap. --seeds races each N times with different luck.
// --rivals puts the bots in the full field instead of solo; with --seeds it reports how the field got on too.
// --as <driver> puts the bots in that driver's car, default glim; the rest of the cast are the rivals.
// `pnpm playtest cars [--seeds N] [--rivals]` has the clean bot drive each of the cars and compares them.
// --manual gives the bots a manual gearbox; without it they drive an automatic.
// `pnpm playtest gears [--seeds N]` has the clean and grip bots drive each car alone in an automatic and in a manual, and
// the clean one in a manual without ever changing gear.
// --venue <id> and --variant standard|reverse|night|extended say where, default Neon Boardwalk, standard.
// `pnpm playtest tour [profile...] [--as id,id] [--difficulty openingAct|headliner|legend] [--seeds N] [--from N] [--json file]` plays whole tours.
// `pnpm playtest tricks [profile...] [--as id,id] [--seeds N] [--costs | --races]` measures the dirty tricks: what each costs, and what they do to a race.
// `pnpm playtest field [--seeds N]` races the AI drivers with one of them in the player's seat; each seed shuffles the grid.
import { createServer } from 'vite';
import { fieldTable } from './field-table.mjs';
import { venueArgs } from './venue-args.mjs';

if (process.argv[2] === 'tour') {
  await import('./playtest-tour.mjs');
  process.exit();
}
if (process.argv[2] === 'tricks') {
  await import('./playtest-tricks.mjs');
  process.exit();
}
const { args, trackFrom } = venueArgs();
const flag = (name) => args.includes(name);
const seeds = flag('--seeds') ? Number(args[args.indexOf('--seeds') + 1]) : 1;

const vite = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom', logLevel: 'error' });
const load = (path) => vite.ssrLoadModule(path);
const { PROFILES } = await load('/src/dev/bot.ts');
const { playtest } = await load('/src/dev/playtest.ts');
const { raceField, shuffledGrid, usualField } = await load('/src/dev/field-race.ts');
const { reseeded, soloLaps } = await load('/src/dev/field-watch.ts');
const { ROSTER, findDriver, rivalsOf } = await load('/src/race/roster.ts');
const track = trackFrom(await load('/src/track/tracks/index.ts'));
const { findCorners } = await load('/src/track/inspect.ts');
const { zoneAt } = await load('/src/track/query.ts');
await vite.close();

const me = findDriver(flag('--as') ? args[args.indexOf('--as') + 1] : 'glim');
if (!me) throw new Error(`--as takes one of ${ROSTER.map((d) => d.id).join(', ')}`);
const rivals = flag('--rivals') ? rivalsOf(me.id) : [];
const solo = new Map(rivals.map((r) => [r.id, soloLaps(track, r)]));
const transmission = flag('--manual') ? 'manual' : 'automatic';
const names = args.filter((a) => a in PROFILES);
const list = (values, digits = 1) => values.map((v) => v.toFixed(digits)).join('  ');
const where = (s) => `${s.toFixed(0)}m ${zoneAt(track, s)?.kind ?? 'road'}`;

const hit = (w) => `${where(w.s)} ${w.side > 0 ? 'R' : 'L'}@${w.speed.toFixed(0)}${w.drifting ? ' sliding' : ''}`;

function show(r) {
  const verdict = r.outcome === 'finish' ? 'FINISHED' : `TIME UP at ${(r.distance * track.def.laps).toFixed(2)} laps`;
  const place = rivals.length ? `  P${r.position} of ${rivals.length + 1}` : '';
  console.log(`\n${r.profile.toUpperCase()}  ${verdict}  total ${r.total.toFixed(2)}s${place}`);
  console.log(`  laps         ${list(r.laps, 2)}`);
  console.log(`  clock spare  ${list(r.gates.map((g) => g.spare))}   (before each gate's bonus)`);
  console.log(`  walls        ${r.walls.length} hits, ${r.scraping.toFixed(1)}s scraping: ${r.walls.map(hit).join(', ')}`);
  console.log(`  showtimes    ${r.showtimes}`);
  console.log(`  drifts       ${r.drifts.length}`);
  for (const d of r.drifts.slice(0, 14)) {
    console.log(
      `    ${where(d.s).padEnd(13)} ${d.duration.toFixed(2)}s  ${((d.angle * 180) / Math.PI).toFixed(0).padStart(2)}°  ${d.speedIn.toFixed(0)} -> ${d.speedOut.toFixed(0)} m/s`,
    );
  }
  if (!flag('--trace')) return;
  for (let i = 0; i < r.trace.length; i += 12) {
    const v = r.trace[i] ?? r.trace[i + 1] ?? 0;
    console.log(`  ${where(i * track.sampleSpacing).padEnd(13)} ${v.toFixed(0).padStart(3)} ${'#'.repeat(Math.round(v / 1.5))}`);
  }
}

/** Seconds each driver takes through every corner tight enough to drift, with Showtime off so only the cornering counts. */
function compareCorners() {
  const time = (name) => {
    const { reached } = playtest(track, me, { ...PROFILES[name], showtimeDelay: null }, [], transmission);
    const at = (s) => reached.find((t, i) => i >= s / track.sampleSpacing && t !== undefined);
    return (c) => at(c.to + 25) - at(c.from - 25);
  };
  const [drift, grip] = [time('clean'), time('grip')];
  console.log('\nTight corners, seconds with and without drifting');
  for (const c of findCorners(track).filter((c) => c.minRadius < 70)) {
    console.log(`  ${where(c.from).padEnd(13)} R${c.minRadius.toFixed(0)}  ${drift(c).toFixed(2)}  vs  ${grip(c).toFixed(2)}`);
  }
}

function showField(seed) {
  const r = raceField(track, shuffledGrid(usualField('glim'), seed));
  const { outcome, position, total } = r.result;
  console.log(`\nFIELD, grid ${seed}  player ${outcome} P${position} of ${total}, ${r.contacts.length} contacts, ${r.places.length} changes of place`);
  for (const c of [...r.racers].sort((a, b) => (a.finishTime ?? Infinity) - (b.finishTime ?? Infinity))) {
    const time = c.finishTime === null ? 'no finish' : c.finishTime.toFixed(2);
    console.log(`  ${c.id.padEnd(8)} from ${c.grid}  ${time.padStart(9)}  laps ${list(c.laps, 2)}  slowest spell ${c.stuck.toFixed(1)}s  walls ${c.scraping.toFixed(1)}s`);
  }
}

/** Average wall time of one step of the whole race, with every car driven by the AI. */
function stepCost() {
  raceField(track, ROSTER);
  const from = performance.now();
  const { racers } = raceField(track, ROSTER);
  const steps = Math.max(...racers.map((r) => r.finishTime)) * 60;
  return (performance.now() - from) / steps;
}

/** The clean bot in every car: solo laps, or with `--rivals` how it does against the other eight. */
function compareCars() {
  const mean = (v) => v.reduce((a, b) => a + b, 0) / v.length;
  console.log(`\nCLEAN bot, ${seeds} race${seeds > 1 ? 's' : ''} ${flag('--rivals') ? 'in the field' : 'alone'} in each car${flag('--manual') ? ', manual' : ''}`);
  console.log('  driver   car            speed accel handl drift  best lap  mean lap  mean total  walls  drifts  showtimes' + (flag('--rivals') ? '  mean place  won  top three' : ''));
  for (const d of ROSTER) {
    const others = flag('--rivals') ? rivalsOf(d.id) : [];
    const runs = Array.from({ length: seeds }, (_, i) => playtest(track, d, { ...PROFILES.clean, seed: i + 1 }, reseeded(others, i), transmission));
    const { name, ratings } = d.car;
    const share = (f) => `${Math.round((100 * runs.filter(f).length) / seeds)}%`;
    const cells = [
      Math.min(...runs.flatMap((r) => r.laps)).toFixed(2).padStart(9),
      mean(runs.flatMap((r) => r.laps)).toFixed(2).padStart(9),
      mean(runs.map((r) => r.total)).toFixed(2).padStart(11),
      mean(runs.map((r) => r.walls.length)).toFixed(1).padStart(6),
      mean(runs.map((r) => r.drifts.length)).toFixed(1).padStart(7),
      mean(runs.map((r) => r.showtimes)).toFixed(1).padStart(10),
    ];
    if (flag('--rivals')) {
      cells.push(mean(runs.map((r) => r.position)).toFixed(1).padStart(11), share((r) => r.position === 1).padStart(4), share((r) => r.position <= 3).padStart(10));
    }
    const late = runs.filter((r) => r.outcome !== 'finish').length;
    console.log(`  ${d.id.padEnd(8)} ${name.padEnd(13)} ${Object.values(ratings).map((v) => String(v).padStart(5)).join(' ')} ${cells.join(' ')}${late ? `  ${late} out of time` : ''}`);
  }
}

/** What changing gear is worth in each car, and what forgetting to costs. */
function compareGearboxes() {
  const mean = (v) => v.reduce((a, b) => a + b, 0) / v.length;
  const race = (d, profile, gearbox) => {
    const runs = Array.from({ length: seeds }, (_, i) => playtest(track, d, { ...profile, seed: i + 1 }, [], gearbox));
    return { runs, total: mean(runs.map((r) => r.total)) };
  };
  console.log(`\nMean total over ${seeds} race${seeds > 1 ? 's' : ''} alone in each car: automatic, manual and the time that saves`);
  console.log('  driver   gears      clean bot                 grip bot            never shifts');
  for (const d of ROSTER) {
    const pair = (profile) => {
      const [a, m] = ['automatic', 'manual'].map((gearbox) => race(d, profile, gearbox).total);
      return `${a.toFixed(2)}  ${m.toFixed(2)} ${(100 * (1 - m / a)).toFixed(1).padStart(5)}%`;
    };
    const never = race(d, { ...PROFILES.clean, shiftDelay: null }, 'manual');
    const late = never.runs.filter((r) => r.outcome !== 'finish').length;
    console.log(
      `  ${d.id.padEnd(8)} ${String(d.spec.gears.length).padStart(5)}   ${pair(PROFILES.clean)}   ${pair(PROFILES.grip)}   ${never.total.toFixed(2)}${late ? `  ${late} out of time` : ''}`,
    );
  }
}

if (args.includes('gears')) {
  compareGearboxes();
  process.exit();
}
if (args.includes('cars')) {
  compareCars();
  process.exit();
}
if (args.includes('field')) {
  for (let seed = 0; seed < seeds; seed++) showField(seed);
  console.log(`\nOne step of the nine-car race takes ${stepCost().toFixed(3)} ms on average`);
  process.exit();
}
for (const name of names.length ? names : Object.keys(PROFILES)) {
  const profile = PROFILES[name];
  if (seeds === 1) {
    show(playtest(track, me, profile, rivals, transmission));
    continue;
  }
  const runs = Array.from({ length: seeds }, (_, i) => playtest(track, me, { ...profile, seed: i + 1 }, reseeded(rivals, i), transmission));
  const range = (values, digits = 1) => {
    const v = values.filter((x) => x !== undefined).sort((a, b) => a - b);
    return v.length ? `${v[0].toFixed(digits)} / ${v[v.length >> 1].toFixed(digits)} / ${v[v.length - 1].toFixed(digits)}` : '-';
  };
  const finished = runs.filter((r) => r.outcome === 'finish');
  console.log(`\n${name.toUpperCase()}  ${finished.length} of ${seeds} finished   (best / median / worst below)`);
  console.log(`  lap          ${range(runs.flatMap((r) => r.laps), 2)}`);
  console.log(`  total        ${range(finished.map((r) => r.total), 2)}`);
  console.log(`  tightest gate ${range(runs.map((r) => (r.outcome === 'finish' ? Math.min(...r.gates.map((g) => g.spare)) : 0)))}`);
  console.log(`  at the flag  ${range(finished.map((r) => r.gates.at(-1).spare))}`);
  console.log(`  ran out at   ${range(runs.filter((r) => r.outcome === 'timeUp').map((r) => r.distance * track.def.laps), 2)} laps`);
  console.log(`  wall hits    ${range(runs.map((r) => r.walls.length), 0)}`);
  console.log(`  showtimes    ${range(runs.map((r) => r.showtimes), 0)}`);
  const spots = {};
  for (const w of runs.flatMap((r) => r.walls)) spots[Math.floor(w.s / 50) * 50] = (spots[Math.floor(w.s / 50) * 50] ?? 0) + 1;
  const worst = Object.entries(spots).sort((a, b) => b[1] - a[1]).slice(0, 6);
  console.log(`  worst walls  ${worst.map(([s, n]) => `${where(Number(s))} x${n}`).join(', ')}`);
  if (rivals.length) console.log(fieldTable(runs, solo));
}
if (rivals.length) console.log(`\nOne step of the nine-car race takes ${stepCost().toFixed(3)} ms on average`);
if (!names.length) compareCorners();
