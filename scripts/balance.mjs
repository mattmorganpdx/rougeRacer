// How often a bot wins in each of the nine cars at every stop of the tour, on every core there is:
// `pnpm balance [clean|grip|sloppy] [--venue id] [--variant v] [--seeds N] [--from N] [--as id,id] [--json file]`
// A win rate from N races is good to about ±100/√N points, so use 100 seeds or more before believing one.
// --from starts at another seed: check what was tuned on some races with others.
// --tune [--rounds N] looks for the `RivalRules.lead` of each car that brings its win rate to the one meant, and prints them to
// put in the track's file. Cars that suit the road stay ahead of those that do not, but not by as much.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';

if (!isMainThread) {
  const { runJob } = await import(workerData);
  parentPort.on('message', ({ i, job }) => parentPort.postMessage({ i, race: runJob(job) }));
} else {
  const { build } = await import('vite');
  const { venueArgs } = await import('./venue-args.mjs');
  const { args, venue } = venueArgs();
  const variant = process.argv.includes('--variant') ? venueArgs().variant : undefined;
  const option = (name, otherwise) => (args.includes(name) ? args[args.indexOf(name) + 1] : otherwise);
  const [seeds, from, rounds] = [['--seeds', 40], ['--from', 0], ['--rounds', 4]].map(([name, n]) => Number(option(name, n)));
  const profile = args.find((a) => ['clean', 'grip', 'sloppy'].includes(a)) ?? 'clean';

  const dir = mkdtempSync(join(tmpdir(), 'balance-'));
  await build({ configFile: false, logLevel: 'error', build: { ssr: 'src/dev/balance.ts', outDir: dir, rollupOptions: { output: { entryFileNames: 'balance.mjs' } } } });
  const bundle = pathToFileURL(join(dir, 'balance.mjs')).href;
  const { DRIVERS, STOPS, leadsAt } = await import(bundle);
  const crew = Array.from({ length: Math.max(1, availableParallelism() - 2) }, () => new Worker(new URL(import.meta.url), { workerData: bundle }));
  /** Races for every job, in order. */
  const race = (jobs) => {
    const races = [];
    let next = 0;
    return Promise.all(
      crew.map(
        (worker) =>
          new Promise((done, fail) => {
            const give = () => (next < jobs.length ? worker.postMessage({ i: next, job: jobs[next++] }) : done());
            worker.removeAllListeners('message').on('message', ({ i, race }) => {
              races[i] = race;
              give();
            });
            worker.once('error', fail);
            give();
          }),
      ),
    ).then(() => races);
  };

  const mean = (v) => v.reduce((a, b) => a + b, 0) / v.length;
  const share = (v, f) => (100 * v.filter(f).length) / v.length;
  const won = (races) => share(races, (r) => r.position === 1);
  const only = option('--as')?.split(',');
  const drivers = DRIVERS.filter((d) => !only || only.includes(d.id));
  const stops = STOPS.filter((s) => (!venue || s.venue === venue) && (!variant || s.variant === variant));
  const nameOf = (s) => `${s.venue} ${s.variant}`;
  /** Races at each stop for each driver; `leads` are by stop, then car. */
  const field = async (stops, leads) => {
    const jobs = stops.flatMap((s, k) => drivers.flatMap((d) => Array.from({ length: seeds }, (_, i) => ({ ...s, profile, driver: d.id, seed: from + i, lead: leads?.[k] }))));
    const races = await race(jobs);
    return stops.map((_, k) => drivers.map((_, c) => races.slice((k * drivers.length + c) * seeds, (k * drivers.length + c + 1) * seeds)));
  };

  /** Seconds of margin a car should have over the best rival: about -0.3 wins two races in five. */
  const MEANT = { middle: -0.3, least: -0.5, most: -0.02, keep: 0.25 };
  /** Metres of lead that a second of margin takes. Low, because where the band has little to give it takes many more. */
  const METRES = 30;
  const MOST = 120;

  if (args.includes('--tune')) {
    const leads = stops.map((s) => Object.fromEntries(DRIVERS.map((d) => [d.car, 0])));
    let meant;
    for (let round = 0; round <= rounds; round++) {
      const margins = (await field(stops, leads)).map((cars) => cars.map((races) => mean(races.map((r) => Math.max(-6, Math.min(6, r.margin))))));
      meant ??= margins.map((m) => m.map((x) => Math.min(MEANT.most, Math.max(MEANT.least, MEANT.middle + MEANT.keep * (x - mean(m))))));
      const off = margins.map((m, k) => Math.max(...m.map((x, c) => Math.abs(x - meant[k][c]))));
      console.log(`round ${round}: furthest off, seconds  ${off.map((o) => o.toFixed(2)).join('  ')}`);
      if (round === rounds) break;
      margins.forEach((m, k) => m.forEach((x, c) => {
        const { car } = drivers[c];
        leads[k][car] = Math.max(-MOST, Math.min(MOST, leads[k][car] + METRES * (x - meant[k][c])));
      }));
    }
    stops.forEach((s, k) => console.log(`${nameOf(s).padEnd(28)} lead: { ${drivers.map(({ car }) => `${car}: ${Math.round(leads[k][car])}`).join(', ')} },`));
  } else {
    const all = await field(stops);
    console.log(`${profile.toUpperCase()} bot, ${seeds} races in each car: won % / top three %, then for all of them together`);
    console.log(`${''.padEnd(28)}${drivers.map((d) => d.id.padStart(8)).join('')}   mean  best:worst  place  finished  total s  spare s  walls  rival hits/lap  stuck`);
    stops.forEach((s, k) => {
      const wins = all[k].map(won);
      const races = all[k].flat();
      const cells = all[k].map((r, c) => `${wins[c].toFixed(0)}/${share(r, (x) => x.position <= 3).toFixed(0)}`.padStart(8)).join('');
      const spare = races.flatMap((r) => r.spare ?? []).sort((a, b) => a - b);
      const hits = races.reduce((sum, r) => sum + r.rivalHits, 0) / races.reduce((sum, r) => sum + r.rivalLaps, 0);
      console.log(
        `${nameOf(s).padEnd(28)}${cells} ${`${mean(wins).toFixed(0)}%`.padStart(6)} ${(Math.min(...wins) > 0 ? (Math.max(...wins) / Math.min(...wins)).toFixed(1) : '-').padStart(11)} ${mean(races.map((r) => r.position)).toFixed(1).padStart(6)} ${`${share(races, (r) => r.finished).toFixed(0)}%`.padStart(9)} ${mean(races.map((r) => r.total)).toFixed(0).padStart(8)} ${(spare[spare.length >> 1] ?? NaN).toFixed(1).padStart(8)} ${mean(races.map((r) => r.walls)).toFixed(1).padStart(6)} ${hits.toFixed(2).padStart(15)} ${String(races.reduce((sum, r) => sum + r.stuck, 0)).padStart(6)}`,
      );
    });
    const out = option('--json');
    if (out) writeFileSync(out, JSON.stringify(stops.map((s, k) => ({ ...s, profile, from, cars: drivers.map((d, c) => ({ driver: d.id, races: all[k][c] })) }))));
  }
  await Promise.all(crew.map((w) => w.terminate()));
  rmSync(dir, { recursive: true });
}
