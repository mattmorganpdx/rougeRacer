// `pnpm playtest tour`: see scripts/playtest.mjs. Whole tours with each bot on every core there is, and how they ended.
// --from starts at another seed, to check what was tuned on some tours with others. --json <file> keeps all there is to know about them.
import { writeFileSync } from 'node:fs';
import { crew } from './crew.mjs';

const args = process.argv.slice(2);
const option = (name, otherwise) => (args.includes(name) ? args[args.indexOf(name) + 1] : otherwise);
const LEVELS = ['openingAct', 'headliner', 'legend'];
const BOTS = ['clean', 'grip', 'sloppy'];
const [seeds, from] = [Number(option('--seeds', 10)), Number(option('--from', 0))];
const drivers = option('--as', 'glim').split(',');
const levels = args.includes('--difficulty') ? [option('--difficulty')] : LEVELS;
if (!levels.every((l) => LEVELS.includes(l))) throw new Error(`--difficulty takes one of ${LEVELS.join(', ')}`);
const named = args.filter((a) => BOTS.includes(a));
const bots = named.length ? named : BOTS;

const { work, dismiss } = await crew('src/dev/tour-run.ts', 'summarizeTour');
const groups = levels.flatMap((difficulty) => bots.flatMap((profile) => drivers.map((driver) => ({ difficulty, profile, driver }))));
const tours = await work(groups.flatMap((g) => Array.from({ length: seeds }, (_, i) => ({ ...g, seed: from + i }))));
await dismiss();
const out = option('--json');
if (out) writeFileSync(out, JSON.stringify(groups.map((g, k) => ({ ...g, from, tours: tours.slice(k * seeds, (k + 1) * seeds) }))));

const sum = (v) => v.reduce((a, b) => a + b, 0);
const mean = (v) => (v.length ? sum(v) / v.length : NaN);
console.log(`${seeds} tours each${drivers.length > 1 ? `, as ${drivers.join(', ')}` : ` as ${drivers[0]}`}. Places are among the drivers at the end; "cut" is out of time with no encores left.\n`);
console.log('difficulty  bot     driver     P1 P2 P3 P4 P5 P6 P7 P8 P9   won  top3   cut  encores  points   gap  mean place by leg   won by leg     tricks hit/dodged a race  videos S A B C');
groups.forEach((g, k) => {
  const runs = tours.slice(k * seeds, (k + 1) * seeds);
  const over = runs.filter((r) => !r.outcome.cut);
  const places = Array.from({ length: 9 }, (_, i) => over.filter((r) => r.outcome.place === i + 1).length);
  const share = (n) => `${Math.round((100 * n) / seeds)}%`;
  const races = runs.flatMap((r) => r.races);
  const legs = [0, 1, 2].map((leg) => races.filter((r) => Math.floor(r.stop / 4) === leg));
  const each = (f, digits = 1) => legs.map((l) => (l.length ? f(l).toFixed(digits) : '-').padStart(4)).join(' ');
  console.log(
    [
      g.difficulty.padEnd(11), g.profile.padEnd(7), g.driver.padEnd(8), places.map((n) => String(n).padStart(2)).join(' '),
      share(places[0]).padStart(5), share(sum(places.slice(0, 3))).padStart(5), share(runs.length - over.length).padStart(5),
      mean(runs.map((r) => r.encoresUsed)).toFixed(1).padStart(8), mean(runs.map((r) => r.points)).toFixed(0).padStart(7),
      mean(runs.map((r) => r.points - r.best)).toFixed(0).padStart(5), `  ${each((l) => mean(l.map((r) => r.position)))}`,
      `     ${each((l) => (100 * l.filter((r) => r.position === 1 && r.outcome === 'finish').length) / l.length, 0)}`,
      `     ${mean(races.map((r) => r.hit)).toFixed(1)} / ${mean(races.map((r) => r.dodged)).toFixed(1)} of ${mean(races.map((r) => r.played)).toFixed(1)}`,
      `       ${['S', 'A', 'B', 'C'].map((grade) => String(runs.flatMap((r) => r.grades).filter((v) => v === grade).length).padStart(3)).join(' ')}`,
    ].join(' '),
  );
});

console.log('\nStop by stop: mean place, and out of time per hundred tries');
groups.forEach((g, k) => {
  const races = tours.slice(k * seeds, (k + 1) * seeds).flatMap((r) => r.races);
  const stops = Array.from({ length: 12 }, (_, i) => races.filter((r) => r.stop === i));
  const cell = (l) => (l.length ? `${mean(l.map((r) => r.position)).toFixed(1)}/${((100 * l.filter((r) => r.outcome === 'timeUp').length) / l.length).toFixed(0)}` : '-').padStart(7);
  console.log(`${g.difficulty.padEnd(11)} ${g.profile.padEnd(7)} ${g.driver.padEnd(8)} ${stops.map(cell).join('')}`);
});
