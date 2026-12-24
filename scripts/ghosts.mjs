// The ghosts that come with the game (`src/race/ghost/staff/`): `pnpm ghosts` records them again, on every core there is,
// `--tier rookie` (or staff, or ace) only that one of each, and `pnpm ghosts --check [--seeds N]` has the bots race against those there are.
// To be done again whenever `SIM_VERSION` goes up, or for a new or changed layout; `src/race/ghost/staff/staff.test.ts` says when.
// For each layout it takes the driver whose car is in the middle there, and three of their races: a tidy one that takes its time, which three in
// four of the sloppy bot's in any car are quicker than, for somebody new to chase and to learn the road from; one a little slower than the clean bot drives
// it nearly every time; and one a little quicker than it hardly ever is, for whoever has beaten that.
import { writeFileSync } from 'node:fs';
import { crew } from './crew.mjs';

const args = process.argv.slice(2);
const only = args.includes('--tier') ? args[args.indexOf('--tier') + 1] : null;
const seeds = args.includes('--seeds') ? Number(args[args.indexOf('--seeds') + 1]) : 48;
const { source, work, dismiss } = await crew('src/dev/staff-run.ts', 'runStaff');
const { PLACES, OPEN, EVERYBODY, TIERS } = source;
/** Neighbouring seeds have the bot wander about its line nearly alike. These have it do so in every way there is. */
const luck = (i) => i * 61;
const range = (n) => Array.from({ length: n }, (_, i) => i);
const sorted = (v) => [...v].sort((a, b) => a - b);
const middle = (v) => sorted(v)[v.length >> 1];
const seconds = (steps) => (steps / 60).toFixed(2);
const id = ({ venue, variant }) => (variant === 'standard' ? venue : `${venue}:${variant}`);

/** Seconds slower than nine in ten of the clean bot's races, and quicker than nine in ten. */
const MARGIN = { staff: 0.5, ace: 0.5 };
/** Ways to take it easy; to drive a little worse than the clean bot; and a little better. */
const EASY = range(16).map((i) => ({ cornerSpeed: 0.52 + i * 0.02, line: 0.4, driftChance: 0.5, showtimeDelay: 2 }));
const CALM = [{ cornerSpeed: 0.9 }, { cornerSpeed: 0.88 }, { cornerSpeed: 0.86, showtimeDelay: 1 }, { line: 0.4 }, { line: 0.3, cornerSpeed: 0.9 }, { showtimeDelay: 2 }];
const KEEN = [{ cornerSpeed: 0.95 }, { cornerSpeed: 0.97, line: 0.75 }, { line: 0.8 }, { cornerSpeed: 0.95, showtimeDelay: 0.1, reaction: 0.08 }, { cornerSpeed: 0.98, reaction: 0.06, line: 0.8, showtimeDelay: 0.1 }, { reaction: 0.05, anticipation: 0.14, cornerSpeed: 0.94, wander: 0.2, showtimeDelay: 0.1 }];

if (args.includes('--check')) {
  console.log(`Time Attack against the staff's ghosts, ${seeds} races each. Behind the ghost at the flag, best / median / worst, and how many beat it`);
  for (const [profile, against] of [['sloppy', 'rookie'], ['sloppy', 'staff'], ['clean', 'staff'], ['clean', 'ace']]) {
    console.log(`\n${profile.toUpperCase()} bot against ${against}`);
    for (const place of PLACES) {
      const own = await work(range(seeds).map((i) => ({ ...place, profile, seed: luck(i) + 7, driver: source.driverOf(place), against })));
      const others = await work(EVERYBODY.flatMap((d) => range(Math.ceil(seeds / 4)).map((i) => ({ ...place, profile, seed: luck(i * 4) + 23, driver: d, against }))));
      const behind = sorted(own.flatMap((r) => r.behind ?? []));
      const beat = (races) => `${Math.round((100 * races.filter((r) => r.behind < 0).length) / races.length)}%`.padStart(4);
      const line = behind.length ? [behind[0], middle(behind), behind.at(-1)].map((v) => `${v > 0 ? '+' : ''}${v.toFixed(2)}`.padStart(7)).join(' ') : 'never finished';
      console.log(`  ${id(place).padEnd(28)} ${source.driverOf(place).padEnd(8)} ${line}  ${beat(own)}   in any of the twelve cars ${beat(others)}`);
    }
  }
} else {
  const files = {};
  // Those of the night are those of the day (`withNights`).
  for (const place of PLACES.filter((p) => p.variant !== 'night')) {
    const clean = await work(OPEN.flatMap((driver) => range(seeds).map((i) => ({ ...place, driver, seed: luck(i), profile: 'clean' }))));
    const times = OPEN.map((driver, d) => ({ driver, times: sorted(clean.slice(d * seeds, (d + 1) * seeds).map((r) => r.steps ?? Infinity)) }));
    const usual = middle(times.map((t) => middle(t.times)));
    const { driver, times: own } = times.find((t) => middle(t.times) === usual);
    const slow = own[Math.floor(own.length * 0.9)] + MARGIN.staff * 60;
    const quick = own[Math.floor(own.length * 0.1)] - MARGIN.ace * 60;
    // In whichever of the open cars.
    const lost = sorted((await work(OPEN.flatMap((driver) => range(seeds / 4).map((i) => ({ ...place, driver, seed: luck(i), profile: 'sloppy' }))))).map((r) => r.steps ?? Infinity));
    const pick = async (twists, target, each = Math.ceil(seeds / 2)) => {
      const jobs = twists.flatMap((twist) => range(each).map((i) => ({ ...place, driver, seed: luck(i * 2), profile: 'clean', twist })));
      const found = (await work(jobs)).map((r, i) => ({ steps: r.steps ?? Infinity, job: jobs[i] })).sort((a, b) => Math.abs(a.steps - target) - Math.abs(b.steps - target))[0];
      return (await work([{ ...found.job, code: true }]))[0];
    };
    const pickers = [() => pick(EASY, lost[Math.floor(lost.length * 0.75)], 4), () => pick(CALM, slow), () => pick(KEEN, quick)];
    const ghosts = [];
    for (const [i, make] of pickers.entries()) ghosts.push(only && TIERS[i] !== only ? source.staffOf(place, i) : await make());
    console.log(`${id(place).padEnd(28)} ${driver.padEnd(8)} usually ${seconds(usual)}, ${TIERS.map((tier, i) => `${tier} ${seconds(ghosts[i].steps)}`).join(', ')}, ${ghosts.reduce((sum, g) => sum + g.code.length, 0)} letters`);
    (files[place.venue] ??= {})[id(place)] = ghosts.map((g) => g.code);
  }
  for (const [venue, ghosts] of Object.entries(files)) {
    const lines = Object.entries(ghosts).map(([track, codes]) => `  '${track}': [\n${codes.map((c) => `    '${c}',\n`).join('')}  ],\n`);
    writeFileSync(`src/race/ghost/staff/${venue}.ts`, `import type { StaffGhosts } from '.';\n\n/** Made by \`pnpm ghosts\`. */\nexport const GHOSTS: StaffGhosts = {\n${lines.join('')}};\n`);
  }
}
await dismiss();
