// How much Rex and SYNTHIA talk in a race, on every core there is: `node scripts/commentary.mjs [--seeds N] [--from N] [--calls N] [--venue id] [--as id,id] [--bot clean,sloppy] [--full | --off] [--tricks] [--read] [--cells]`
// Bots race in the full field at every venue, N times each as a Lumigram, a Misfire and a Zinger; each race is called `--calls` times with
// other luck in the lines. --tricks has the dirty tricks of Free Race in it. --read is with the voices off, where the time is that of the captions.
// It is Highlights unless told otherwise. --cells has every driver at every venue.
// Everything is from GO to the flag. A stretch is talk without a second's pause: the longest of a race, in the middle one of the races, in 95% of them and at most.
// Then what became of all there was to say: see `Fate` in src/mc/commentary.ts.
import { crew } from './crew.mjs';
import { venueArgs } from './venue-args.mjs';

const { args, venue, variant } = venueArgs();
const option = (name, otherwise) => (args.includes(name) ? args[args.indexOf(name) + 1] : otherwise);
const [seeds, from, calls] = [['--seeds', 5], ['--from', 0], ['--calls', 4]].map(([name, n]) => Number(option(name, n)));
const drivers = option('--as', 'glim,razz,ruckus').split(',');
const bots = option('--bot', 'clean,sloppy').split(',');
const [tricks, voices] = [args.includes('--tricks'), !args.includes('--read')];
const detail = args.includes('--full') ? 'full' : args.includes('--off') ? 'off' : 'highlights';
const venues = venue ? [venue] : ['neon-boardwalk', 'backlot-boulevard', 'galleria-loop', 'laser-peak'];

const { work, dismiss } = await crew('src/dev/commentary-run.ts', 'runJob');
const cells = venues.flatMap((venue) => drivers.map((driver) => ({ venue, driver })));
const jobs = cells.flatMap((c) => bots.flatMap((profile) => Array.from({ length: seeds }, (_, i) => ({ ...c, variant, profile, seed: from + i, tricks, voices, detail, calls }))));
const all = await work(jobs);
await dismiss();

const mean = (v) => v.reduce((a, b) => a + b, 0) / v.length;
const at = (v, p) => [...v].sort((a, b) => a - b)[Math.min(v.length - 1, Math.floor(v.length * p))];
const percent = (part, whole) => `${((100 * part) / (whole || 1)).toFixed(0)}%`;
const row = (name, runs) => {
  const shares = runs.map((r) => (100 * r.talk) / r.race);
  const stretches = runs.map((r) => r.stretch);
  const sum = (key) => runs.reduce((all, r) => all + r[key], 0);
  const columns = [
    [`${mean(shares).toFixed(0)}%`, 7],
    [`${at(shares, 0).toFixed(0)}-${at(shares, 1).toFixed(0)}%`, 9],
    [at(stretches, 0.5).toFixed(1), 10],
    [at(stretches, 0.95).toFixed(1), 7],
    [at(stretches, 1).toFixed(1), 7],
    [mean(runs.map((r) => (60 * r.remarks) / r.race)).toFixed(1), 13],
    [percent(sum('replies'), sum('remarks')), 11],
    [percent(sum('hers'), sum('lines')), 9],
  ];
  console.log(name.padEnd(28) + columns.map(([text, width]) => text.padStart(width)).join(''));
};
const where = (test) => all.filter((_, i) => test(jobs[i])).flat();
console.log(`${detail.toUpperCase()}: ${seeds} races (from seed ${from}) as each of ${drivers} by each of ${bots}, called ${calls} times each: ${all.flat().length} calls${tricks ? ', with tricks' : ''}, ${voices ? 'voices on' : 'voices off'}`);
console.log(`${''.padEnd(28)}talking    range   stretch    95%   most  remarks/min  answered  SYNTHIA`);
for (const v of venues) row(v, where((j) => j.venue === v));
for (const d of drivers) row(d, where((j) => j.driver === d));
for (const b of bots) row(`${b} bot`, where((j) => j.profile === b));
if (args.includes('--cells')) for (const c of cells) row(`${c.venue} ${c.driver}`, where((j) => j.venue === c.venue && j.driver === c.driver));
row('all', all.flat());

const races = all.flat();
const kinds = new Map();
for (const { fates, late } of races) {
  for (const [kind, counts] of Object.entries(fates)) {
    const sum = kinds.get(kind) ?? { late: [] };
    kinds.set(kind, sum);
    for (const [fate, n] of Object.entries(counts)) sum[fate] = (sum[fate] ?? 0) + n;
    sum.late.push(...(late[kind] ?? []));
  }
}
const FATES = ['said', 'repeat', 'withdrawn', 'old', 'filler'];
console.log(`\nA race, on average     raised${FATES.map((f) => f.padStart(11)).join('')}   seconds late: median    95%`);
for (const [kind, sum] of [...kinds].sort(([, a], [, b]) => (b.said ?? 0) - (a.said ?? 0))) {
  const each = FATES.map((f) => (sum[f] ?? 0) / races.length);
  const late = sum.late.length > 0 ? `${at(sum.late, 0.5).toFixed(1).padStart(24)}${at(sum.late, 0.95).toFixed(1).padStart(7)}` : '';
  console.log(`${kind.padEnd(20)}${each.reduce((a, b) => a + b).toFixed(2).padStart(8)}${each.map((n) => n.toFixed(2).padStart(11)).join('')}${late}`);
}
