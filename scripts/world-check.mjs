// Puts up every venue in headless Chrome, one after the other in one renderer: `pnpm worlds [--venue id]`
// Reports how long each takes to build and the most it has to draw anywhere on the lap, with the field ahead of the player.
// Then goes round them all ten times and fails if the GPU is left holding more and more.
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const ROUNDS = 10;
const at = process.argv.indexOf('--venue');
const venue = at < 0 ? null : process.argv[at + 1];

const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: process.env.GPU ? ['--use-angle=gl'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const problems = [];
page.on('pageerror', (e) => problems.push(String(e)));
page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
await page.route('**/favicon.ico', (r) => r.fulfill({ status: 204 }));
await page.goto(`${server.resolvedUrls.local[0]}src/render/renderer.ts`);

const { tracks, held } = await page.evaluate(
  async ({ venue, ROUNDS }) => {
    const paths = ['/src/render/renderer.ts', '/src/core/events.ts', '/src/track/tracks/index.ts', '/src/track/variants.ts', '/src/race/roster.ts', '/src/race/racers.ts'];
    const [{ Renderer }, { EventBus }, { venues, venueTrack }, { variantsOf }, { ROSTER, rivalsOf }, { createRacers }] = await Promise.all(paths.map((p) => import(p)));
    const stops = venues.filter((v) => !venue || v.id === venue).flatMap((v) => variantsOf(v).map((variant) => ({ venue: v.id, variant, track: venueTrack(v.id, variant) })));
    if (!stops.length) throw new Error(`No venue "${venue}". There are: ${venues.map((v) => v.id).join(', ')}`);

    document.body.innerHTML = '<canvas style="position:fixed;inset:0;width:100vw;height:100vh"></canvas>';
    const bus = new EventBus();
    const renderer = new Renderer(document.querySelector('canvas'), stops[0].track, bus);
    bus.emit('phase', { phase: 'racing', previous: 'countdown' });

    const visit = (stop, spots) => {
      const racers = createRacers(stop.track, ROSTER[0], rivalsOf(ROSTER[0].id));
      bus.emit('gridReset', { player: ROSTER[0].id });
      bus.emit('venueSelected', stop);
      const from = performance.now();
      renderer.render(racers);
      const built = performance.now() - from;
      let [calls, triangles, where] = [0, 0, 0];
      for (let i = 0; i < spots; i++) {
        const { length } = stop.track;
        racers.forEach(({ car }, k) => {
          const c = stop.track.sampleAt((i / spots) * length + k * 9);
          const lateral = ((k % 3) - 1) * 3;
          Object.assign(car, { s: c.s, lateral, x: c.pos.x + c.right.x * lateral, y: c.pos.y, z: c.pos.z + c.right.z * lateral, heading: Math.atan2(c.tangent.x, c.tangent.z) });
        });
        renderer.render(racers);
        const { stats } = renderer;
        calls = Math.max(calls, stats.calls);
        if (stats.triangles > triangles) [triangles, where] = [stats.triangles, i / spots];
      }
      return { id: stop.track.def.id, built, calls, triangles, where };
    };
    const holding = () => {
      const { geometries, textures, programs } = renderer.stats;
      return { geometries, textures, programs };
    };

    const tracks = stops.map((stop) => visit(stop, 60));
    const held = [holding()];
    for (let round = 1; round < ROUNDS; round++) {
      for (const stop of stops) visit(stop, 2);
      held.push(holding());
    }
    return { tracks, held };
  },
  { venue, ROUNDS },
);

for (const { id, built, calls, triangles, where } of tracks) {
  console.log(`${id.padEnd(30)} built in ${built.toFixed(0).padStart(4)} ms   at most ${calls} draw calls, ${triangles} triangles (at ${where.toFixed(2)} of the lap)`);
}
for (const kind of Object.keys(held[0])) {
  const counts = held.map((h) => h[kind]);
  console.log(`${kind.padEnd(12)} after each round: ${counts.join(' ')}`);
  // The first round looks all the way round each lap, so more has been sent to the GPU by the end of it.
  if (counts.at(-1) > counts[1]) problems.push(`${kind} grew from ${counts[1]} to ${counts.at(-1)}`);
}
await browser.close();
await server.close();
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
