// `pnpm playtest tricks`: see scripts/playtest.mjs. What each dirty trick costs, and what they do to a race at each level.
import { crew } from './crew.mjs';

const args = process.argv.slice(2);
const option = (name, otherwise) => (args.includes(name) ? args[args.indexOf(name) + 1] : otherwise);
const seeds = Number(option('--seeds', 4));
const drivers = option('--as', 'glim').split(',');
const BOTS = ['clean', 'grip', 'sloppy'];
const named = args.filter((a) => BOTS.includes(a));
const bots = named.length ? named : BOTS;
const STOPS = ['neon-boardwalk', 'galleria-loop', 'laser-peak', 'backlot-boulevard'].flatMap((venue) => ['standard', 'reverse', 'extended'].map((variant) => ({ venue, variant })));
const sum = (v) => v.reduce((a, b) => a + b, 0);
const mean = (v) => (v.length ? sum(v) / v.length : NaN);
/** Mean and what it is good to, two standard errors either way. */
const about = (v, digits = 1) => `${mean(v).toFixed(digits)} ±${(2 * Math.sqrt(mean(v.map((x) => (x - mean(v)) ** 2)) / v.length)).toFixed(digits)}`;

if (!args.includes('--races')) {
  const { work, dismiss } = await crew('src/dev/trick-run.ts', 'trickCost');
  console.log(`Alone on the road with whoever does it, ${seeds} races at each of ${STOPS.length} tracks: seconds that one trick costs`);
  console.log('trick          bot     sees them  tricks  hit  dodged   s per trick      s per hit   walls per trick');
  const groups = ['cone-spill', 'slick', 'spotlight', 'feedback', 'loophole'].flatMap((trick) => bots.flatMap((profile) => [true, false].map((alert) => ({ trick, profile, alert }))));
  const runs = await work(groups.flatMap((g) => STOPS.flatMap((stop) => Array.from({ length: seeds }, (_, seed) => ({ ...g, ...stop, seed })))));
  await dismiss();
  groups.forEach(({ trick, profile, alert }, k) => {
    const size = STOPS.length * seeds;
    const of = runs.slice(k * size, (k + 1) * size).filter((r) => r.count > 0);
    const count = sum(of.map((r) => r.count));
    const hits = of.filter((r) => r.hit > 0);
    console.log(
      `${trick.padEnd(14)} ${profile.padEnd(7)} ${(alert ? 'yes' : 'no').padEnd(9)} ${String(count).padStart(6)} ${String(sum(of.map((r) => r.hit))).padStart(4)} ${String(sum(of.map((r) => r.dodged))).padStart(7)}` +
        `   ${about(of.map((r) => r.seconds / r.count), 2).padStart(12)}   ${(sum(hits.map((r) => r.seconds)) / sum(hits.map((r) => r.hit))).toFixed(2).padStart(10)}   ${(sum(of.map((r) => r.walls)) / count).toFixed(2).padStart(10)}`,
    );
  });
}

if (!args.includes('--costs')) {
  const { work, dismiss } = await crew('src/dev/trick-run.ts', 'raceTricks');
  const LEVELS = [0, 1, 2, 3];
  const groups = drivers.flatMap((driver) => bots.flatMap((profile) => LEVELS.map((level) => ({ driver, profile, level }))));
  const races = await work(groups.flatMap((g) => STOPS.flatMap((stop) => Array.from({ length: seeds }, (_, seed) => ({ ...g, ...stop, seed })))));
  await dismiss();
  const size = STOPS.length * seeds;
  console.log(`\nIn the field, as the last stop of a tour with the rivals of its second leg: ${seeds} races at each of ${STOPS.length} tracks, against the same with no tricks`);
  console.log('driver   bot     level  tricks  own   on the player hit/dodged   place         places lost    seconds lost   won   out of time');
  groups.forEach(({ driver, profile, level }, k) => {
    const of = races.slice(k * size, (k + 1) * size);
    const none = races.slice((k - level) * size, (k - level + 1) * size);
    const all = of.flatMap((r) => Object.entries(r.tricks).filter(([id]) => id !== 'synthia-encore').map(([, t]) => t));
    const both = of.map((r, i) => [r, none[i]]).filter(([a, b]) => a.outcome === 'finish' && b.outcome === 'finish');
    console.log(
      `${driver.padEnd(8)} ${profile.padEnd(7)} ${String(level).padStart(5)} ${(sum(all.map((t) => t.played)) / size).toFixed(1).padStart(7)} ${(sum(of.flatMap((r) => Object.values(r.tricks).map((t) => t.own))) / size).toFixed(1).padStart(4)}` +
        `   ${`${(sum(all.map((t) => t.player.hit)) / size).toFixed(2)} / ${(sum(all.map((t) => t.player.dodged)) / size).toFixed(2)}`.padStart(24)}   ${about(of.map((r) => r.position)).padStart(9)}` +
        `   ${about(of.map((r, i) => r.position - none[i].position), 2).padStart(12)}   ${about(both.map(([a, b]) => a.total - b.total), 2).padStart(13)}   ${`${Math.round((100 * of.filter((r) => r.position === 1 && r.outcome === 'finish').length) / size)}%`.padStart(4)}   ${of.filter((r) => r.outcome === 'timeUp').length}`,
    );
  });
  console.log('\nBy trick, at every level together: hit/dodged');
  for (const id of [...new Set(races.flatMap((r) => Object.keys(r.tricks)))]) {
    const of = races.flatMap((r) => r.tricks[id] ?? []);
    const total = (who, result) => sum(of.map((t) => t[who][result]));
    const played = sum(of.map((t) => t.played));
    console.log(`  ${id.padEnd(15)} ${String(played).padStart(5)} played   player ${total('player', 'hit')}/${total('player', 'dodged')}   rivals ${total('rivals', 'hit')}/${total('rivals', 'dodged')}, ${(total('rivals', 'hit') / played).toFixed(2)} hit each`);
  }
}
