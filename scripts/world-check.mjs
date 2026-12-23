// Puts up every venue in headless Chrome, one after the other in one renderer: `pnpm worlds [--venue id]`
// Reports how long each takes to build and the most it has to draw anywhere on the lap, with the field ahead of the player.
// With GPU=1 it draws on the real graphics card, not in software, and says how long a frame takes at the heaviest view.
// Without --venue it also puts up the bonus stages. Then goes round them all ten times and fails if the GPU is left holding more and more.
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const ROUNDS = 10;
const at = process.argv.indexOf('--venue');
const venue = at < 0 ? null : process.argv[at + 1];

const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome', args: process.env.GPU ? ['--use-angle=gl', '--ignore-gpu-blocklist', '--enable-gpu'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const problems = [];
page.on('pageerror', (e) => problems.push(String(e)));
page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
await page.route('**/favicon.ico', (r) => r.fulfill({ status: 204 }));
await page.goto(`${server.resolvedUrls.local[0]}src/render/renderer.ts`);

const { card, tracks, held } = await page.evaluate(
  async ({ venue, ROUNDS, timed }) => {
    const paths = ['/src/render/renderer.ts', '/src/core/events.ts', '/src/track/tracks/index.ts', '/src/track/variants.ts', '/src/race/roster.ts', '/src/race/racers.ts', '/src/render/themes/index.ts', '/src/bonus/index.ts'];
    const [{ Renderer }, { EventBus }, { venues, venueTrack }, { variantsOf }, { ROSTER, rivalsOf }, { createRacers }, { loadTheme }, { createBonus, loadStages, STAGES }] = await Promise.all(paths.map((p) => import(p)));
    await loadStages();
    const stops = venues.filter((v) => !venue || v.id === venue).flatMap((v) => variantsOf(v).map((variant) => ({ venue: v.id, variant, track: venueTrack(v.id, variant) })));
    if (!stops.length) throw new Error(`No venue "${venue}". There are: ${venues.map((v) => v.id).join(', ')}`);

    const stages = venue ? [] : Object.keys(STAGES);
    await Promise.all([...stops.map((s) => loadTheme(s.track.def.theme)), ...(stages.length ? [loadTheme('dreamscape')] : [])]);

    document.body.innerHTML = '<canvas style="position:fixed;inset:0;width:100vw;height:100vh"></canvas>';
    const bus = new EventBus();
    const renderer = new Renderer(document.querySelector('canvas'), stops[0].track, bus);
    bus.emit('phase', { phase: 'racing', previous: 'countdown' });

    const gl = document.querySelector('canvas').getContext('webgl2');
    const card = gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER);
    /** Has the venue put up while the old one is still there, a bit in every frame, as behind the tour hub. Or all at once, as when there is no time left. */
    const arrive = async (stop, racers, atOnce) => {
      if (!atOnce) bus.emit('phase', { phase: 'tour', previous: 'results' });
      bus.emit('venueSelected', stop);
      const slices = [];
      do {
        await new Promise((next) => requestAnimationFrame(next));
        const from = performance.now();
        renderer.render(racers);
        slices.push(performance.now() - from);
      } while (renderer.world.track !== stop.track);
      bus.emit('phase', { phase: 'racing', previous: 'countdown' });
      return { built: slices.reduce((a, b) => a + b), frames: slices.length, longest: Math.max(...slices) };
    };
    const visit = async (stop, spots, atOnce = false) => {
      const racers = createRacers(stop.track, ROSTER[0], rivalsOf(ROSTER[0].id));
      bus.emit('gridReset', { player: ROSTER[0].id });
      const arrival = await arrive(stop, racers, atOnce);
      let [calls, triangles, where] = [0, 0, 0];
      const { length } = stop.track;
      const drive = (i) => {
        racers.forEach(({ car }, k) => {
          const c = stop.track.sampleAt((i / spots) * length + k * 9);
          const lateral = ((k % 3) - 1) * 3;
          Object.assign(car, { s: c.s, lateral, x: c.pos.x + c.right.x * lateral, y: c.pos.y, z: c.pos.z + c.right.z * lateral, heading: Math.atan2(c.tangent.x, c.tangent.z) });
        });
        renderer.render(racers);
      };
      for (let i = 0; i < spots; i++) {
        drive(i);
        const { stats } = renderer;
        calls = Math.max(calls, stats.calls);
        if (stats.triangles > triangles) [triangles, where] = [stats.triangles, i / spots];
      }
      // Reading a pixel back waits for the card to be done.
      const frames = [];
      for (let k = 0; timed && spots > 2 && k < 200; k++) {
        const from = performance.now();
        drive(where * spots);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
        frames.push(performance.now() - from);
      }
      frames.sort((a, b) => a - b);
      return { id: stop.track.def.id, ...arrival, calls, triangles, where, frame: frames[100], slow: frames[190] };
    };
    /** Dissolves into a bonus stage, which takes a second, looks at `spots` of it and goes back. */
    const perform = async (id, spots) => {
      const stage = createBonus(id, ROSTER[0]);
      const racers = createRacers(stops[0].track, ROSTER[0], rivalsOf(ROSTER[0].id));
      const slices = [];
      while (renderer.world.track !== stage.track) {
        await new Promise((next) => requestAnimationFrame(next));
        const from = performance.now();
        renderer.render(racers, undefined, [], stage);
        slices.push(performance.now() - from);
      }
      let [calls, triangles, where] = [0, 0, 0];
      const steps = (stage.track.chart.beats * stage.track.chart.secondsPerBeat * 60) / spots;
      for (let i = 0; i < spots; i++) {
        for (let k = 0; k < steps; k++) stage.update(1 / 60, { throttle: 0, brake: 0, steer: 0, showtime: false });
        renderer.render(racers, undefined, [], stage);
        const { stats } = renderer;
        calls = Math.max(calls, stats.calls);
        if (stats.triangles > triangles) [triangles, where] = [stats.triangles, i / spots];
      }
      while (renderer.world.track === stage.track) renderer.render(racers);
      return { id, longest: Math.max(...slices), calls, triangles, where };
    };
    const holding = () => {
      const { geometries, textures, programs } = renderer.stats;
      return { geometries, textures, programs };
    };

    const tracks = [];
    for (const stop of stops) tracks.push(await visit(stop, 60));
    for (const id of stages) tracks.push(await perform(id, 60));
    const held = [holding()];
    for (let round = 1; round < ROUNDS; round++) {
      for (const stop of stops) await visit(stop, 2, true);
      for (const id of stages) await perform(id, 2);
      held.push(holding());
    }
    return { card, tracks, held };
  },
  { venue, ROUNDS, timed: Boolean(process.env.GPU) },
);

console.log(`Drawn by ${card}`);
for (const { id, built, frames, longest, calls, triangles, where, frame, slow } of tracks) {
  const arrival = built ? `built in ${built.toFixed(0).padStart(4)} ms over ${String(frames).padStart(3)} frames, the longest` : 'the longest frame of the way in';
  console.log(`${id.padEnd(26)} ${arrival} ${longest.toFixed(0).padStart(3)} ms   at most ${calls} draw calls, ${triangles} triangles (at ${where.toFixed(2)} of the lap)${frame ? `   a frame takes ${frame.toFixed(1)} ms, one in twenty over ${slow.toFixed(1)}` : ''}`);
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
