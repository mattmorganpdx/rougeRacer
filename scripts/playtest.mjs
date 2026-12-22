// Race the bots in Node, far faster than real time: `pnpm playtest [profile...] [--trace] [--seeds N] [--rivals]`
// profiles: clean, grip, sloppy (default: all). --trace prints speed along the lap. --seeds races each N times with different luck.
// --rivals puts the bots in the full field instead of solo; with --seeds it reports how the field got on too.
// `pnpm playtest field [--seeds N]` races the AI drivers with one of them in the player's seat; each seed shuffles the grid.
import { createServer } from 'vite';
import { fieldTable } from './field-table.mjs';

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const seeds = flag('--seeds') ? Number(args[args.indexOf('--seeds') + 1]) : 1;

const vite = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom', logLevel: 'error' });
const load = (path) => vite.ssrLoadModule(path);
const { PROFILES } = await load('/src/dev/bot.ts');
const { playtest } = await load('/src/dev/playtest.ts');
const { raceField, shuffledGrid } = await load('/src/dev/field-race.ts');
const { reseeded, soloLaps } = await load('/src/dev/field-watch.ts');
const { RIVALS } = await load('/src/race/roster.ts');
const { trackDefs } = await load('/src/track/tracks/index.ts');
const { buildTrack } = await load('/src/track/build.ts');
const { findCorners } = await load('/src/track/inspect.ts');
const { zoneAt } = await load('/src/track/query.ts');
const { comet } = await load('/src/car/specs.ts');
await vite.close();

const track = buildTrack(trackDefs[0]);
const rivals = flag('--rivals') ? RIVALS : [];
const solo = new Map(rivals.map((r) => [r.id, soloLaps(track, r)]));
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
    const { reached } = playtest(track, comet, { ...PROFILES[name], showtimeDelay: null });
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
  const r = raceField(track, shuffledGrid(RIVALS, seed));
  const { outcome, position, total } = r.result;
  console.log(`\nFIELD, grid ${seed}  player ${outcome} P${position} of ${total}, ${r.contacts.length} contacts, ${r.places.length} changes of place`);
  for (const c of [...r.racers].sort((a, b) => (a.finishTime ?? Infinity) - (b.finishTime ?? Infinity))) {
    const time = c.finishTime === null ? 'no finish' : c.finishTime.toFixed(2);
    console.log(`  ${c.id.padEnd(8)} from ${c.grid}  ${time.padStart(9)}  laps ${list(c.laps, 2)}  slowest spell ${c.stuck.toFixed(1)}s  walls ${c.scraping.toFixed(1)}s`);
  }
}

/** Average wall time of one step of the whole race, with every car driven by the AI. */
function stepCost() {
  raceField(track, RIVALS);
  const from = performance.now();
  const { racers } = raceField(track, RIVALS);
  const steps = Math.max(...racers.map((r) => r.finishTime)) * 60;
  return (performance.now() - from) / steps;
}

if (args.includes('field')) {
  for (let seed = 0; seed < seeds; seed++) showField(seed);
  console.log(`\nOne step of the nine-car race takes ${stepCost().toFixed(3)} ms on average`);
  process.exit();
}
for (const name of names.length ? names : Object.keys(PROFILES)) {
  const profile = PROFILES[name];
  if (seeds === 1) {
    show(playtest(track, comet, profile, rivals));
    continue;
  }
  const runs = Array.from({ length: seeds }, (_, i) => playtest(track, comet, { ...profile, seed: i + 1 }, reseeded(rivals, i)));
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
