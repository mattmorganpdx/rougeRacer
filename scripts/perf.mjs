// How long the game takes over things, in headless Chrome: `pnpm perf [--venue id] [--variant v | --all] [--quality low|medium|high] [--repeat n] [--only bench|game] [--json file] [--root dir]`
// By default the standard variant of every venue. For each it reports
//   bench: how long the venue takes to put up, a flight round the lap (240 views, the field ahead), and a whole race of nine cars with the
//          clean bot at the wheel: what a step of the simulation, drawing, the graphics card and the screen each take. Then the memory held after ten
//          changes of venue, and what is left on the heap after each of three races.
//   game:  the built game: how long until the title is up, the longest task of the main thread on every change of venue, and what ten seconds of a race cost it.
// GPU=1 draws on the graphics card. Without it Chrome draws in software, and what "card" and "frame" say only means something next to another run on the same machine.
// Fails if something is over the budget in scripts/budgets.json; times are left out of that with `--no-times`, for a machine that is busy with something else.
// --root measures another checkout with this same script, for a before and after.
import { readFileSync, writeFileSync } from 'node:fs';
import { loadavg } from 'node:os';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { build, createServer, preview } from 'vite';
import { venueArgs } from './venue-args.mjs';

const BUDGETS = JSON.parse(readFileSync(new URL('./budgets.json', import.meta.url), 'utf8'));
const { args, venue, variant } = venueArgs();
const flag = (name) => args.includes(name) && args.splice(args.indexOf(name), 1).length > 0;
const option = (name, usual) => (args.includes(name) ? args.splice(args.indexOf(name), 2)[1] : usual);
const [all, noTimes] = [flag('--all'), flag('--no-times')];
const [quality, repeat, only, json, root] = [option('--quality', null), Number(option('--repeat', 1)), option('--only', null), option('--json', null), resolve(option('--root', '.'))];

const browser = await chromium.launch({
  channel: 'chrome',
  args: [...(process.env.GPU ? ['--use-angle=gl', '--ignore-gpu-blocklist', '--enable-gpu'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']), '--js-flags=--expose-gc', '--enable-precise-memory-info'],
});
const problems = [];
const over = (what, value, most) => value > most && problems.push(`${what}: ${value.toFixed(1)}, and the budget is ${most}`);
const report = { root, gpu: Boolean(process.env.GPU), quality, load: loadavg()[0], bench: [], game: null };
const watch = (page) => page.on('pageerror', (e) => problems.push(`page error: ${e}`));
// Left to itself it would go down a level half way through.
const saved = JSON.stringify({ version: 2, quality: quality ?? 'high' });

const at = (sorted, share) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))];
/** Half of them are at or under the first, 95 in 100 under the second, 99 under the third. */
const spread = (ms) => {
  const sorted = [...ms].sort((a, b) => a - b);
  return [0.5, 0.95, 0.99].map((share) => at(sorted, share));
};
const show = (ms) => ms.map((v) => v.toFixed(1)).join(' / ');

async function bench() {
  const server = await createServer({ root, configFile: false, base: './', server: { port: 0, watch: null, hmr: false }, logLevel: 'error' });
  await server.listen();
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  watch(page);
  await page.route('**/favicon.ico', (r) => r.fulfill({ status: 204 }));
  await page.route('**/bench', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><style>body{margin:0}canvas{position:fixed;inset:0;width:100vw;height:100vh}#ui{position:fixed;inset:0}</style><canvas></canvas><div id="ui"></div>' }));
  await page.goto(`${server.resolvedUrls.local[0]}bench`);
  const cdp = await page.context().newCDPSession(page);
  const heap = async () => {
    for (let i = 0; i < 2; i++) await cdp.send('HeapProfiler.collectGarbage');
    return (await cdp.send('Runtime.getHeapUsage')).usedSize / 1e6;
  };

  const { card, stops } = await page.evaluate(async ({ venue, variant, all, saved }) => {
    const paths = {
      render: '/src/render/renderer.ts', events: '/src/core/events.ts', tracks: '/src/track/tracks/index.ts', variants: '/src/track/variants.ts', roster: '/src/race/roster.ts', racers: '/src/race/racers.ts',
      themes: '/src/render/themes/index.ts', game: '/src/core/game.ts', ui: '/src/ui/ui.ts', mc: '/src/mc/director.ts', options: '/src/core/options.ts', bot: '/src/dev/bot.ts', keys: '/src/dev/bot-keys.ts',
    };
    const m = Object.fromEntries(await Promise.all(Object.entries(paths).map(async ([name, path]) => [name, await import(path)])));
    await Promise.all(m.themes.THEME_IDS.map((id) => m.themes.loadTheme(id)));
    const { venues, venueTrack } = m.tracks;
    const stops = venues.filter((v) => !venue || v.id === venue).flatMap((v) => m.variants.variantsOf(v).filter((w) => all || w === variant).map((w) => ({ venue: v.id, variant: w, track: venueTrack(v.id, w) })));
    if (!stops.length) throw new Error(`Nothing to measure. There are: ${venues.map((v) => v.id).join(', ')}`);
    const store = { getItem: (key) => (key === 'rouge-racer:options' ? saved : null), setItem() {} };
    const { GLIM = m.roster.ROSTER[0] } = m.roster;
    const rivals = m.roster.rivalsOf(GLIM.id);
    const canvas = document.querySelector('canvas');
    const bus = new m.events.EventBus();
    const options = new m.options.Options(store, {}, bus);
    const elsewhere = venueTrack(venues[0].id, 'standard') === stops[0].track ? venueTrack(venues[1].id, 'standard') : venueTrack(venues[0].id, 'standard');
    const renderer = new m.render.Renderer(canvas, elsewhere, bus, options);
    const gl = canvas.getContext('webgl2');
    const pixel = new Uint8Array(4);
    // Reading a pixel back waits for the card to be done.
    const settle = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    const clock = performance.now.bind(performance);
    const nextFrame = () => new Promise((next) => requestAnimationFrame(next));

    const putUp = async (stop) => {
      const racers = m.racers.createRacers(stop.track, GLIM, rivals);
      bus.emit('phase', { phase: 'tour', previous: 'results' });
      bus.emit('venueSelected', stop);
      const slices = [];
      do {
        await nextFrame();
        const from = clock();
        renderer.render(racers);
        slices.push(clock() - from);
      } while (renderer.world.track !== stop.track);
      bus.emit('phase', { phase: 'racing', previous: 'countdown' });
      return slices;
    };

    const fly = (stop) => {
      const VIEWS = 240;
      const racers = m.racers.createRacers(stop.track, GLIM, rivals);
      const out = { submit: [], frame: [], calls: 0, triangles: 0 };
      for (let i = -10; i < VIEWS; i++) {
        racers.forEach(({ car }, k) => {
          const c = stop.track.sampleAt(((i + VIEWS) / VIEWS) * stop.track.length + k * 9);
          const lateral = ((k % 3) - 1) * 3;
          Object.assign(car, { s: c.s, lateral, x: c.pos.x + c.right.x * lateral, y: c.pos.y, z: c.pos.z + c.right.z * lateral, heading: Math.atan2(c.tangent.x, c.tangent.z) });
        });
        const from = clock();
        renderer.render(racers);
        const sent = clock();
        settle();
        if (i < 0) continue;
        out.submit.push(sent - from);
        out.frame.push(clock() - from);
        out.calls = Math.max(out.calls, renderer.stats.calls);
        out.triangles = Math.max(out.triangles, renderer.stats.triangles);
      }
      return out;
    };

    /** The game and its screens, as `main.ts` puts them together, at one venue. */
    const sitDown = (stop) => {
      const own = new m.events.EventBus();
      const root = document.getElementById('ui');
      root.replaceChildren();
      const keyboard = new m.keys.BotKeyboard();
      const game = new m.game.Game({ track: stop.track.def.id, roster: [GLIM, ...rivals], pick: GLIM.id, bus: own, unlocks: [], options: new m.options.Options(store, {}, own) });
      const sound = { unlocked: true, cue() {}, setCredits() {} };
      const ui = new m.ui.GameUi(own, root, game, sound, options, keyboard.input);
      const mc = new m.mc.McDirector(own, root, { venue: stop.venue, variant: stop.variant, laps: stop.track.def.laps, total: game.racers.length }, () => ui.full);
      root.dataset.phase = 'racing';
      for (const type of ['phase', 'gridReset', 'countdown', 'checkpoint', 'wallHit', 'contact']) own.on(type, (e) => bus.emit(type, e));
      return { stop, keyboard, game, ui, mc };
    };
    let table = null;

    /** A race from the lights to the flag, as fast as it goes, drawing one step in `every`. The renderer goes by the time in the race. */
    const race = async (stop, every) => {
      if (table?.stop !== stop) table = sitDown(stop);
      const { keyboard, game, ui, mc } = table;
      const bot = new m.bot.Bot(stop.track, GLIM.spec, m.bot.PROFILES.clean);
      const out = { step: [], draw: [], card: [], ui: [], frame: [], calls: 0, triangles: 0, total: 0 };
      let now = clock();
      performance.now = () => now;
      try {
        game.start();
        for (let n = 0; game.phase !== 'results' && n < 60 * 400; n++) {
          if (game.phase === 'racing') keyboard.press(bot.update(game.car, 1 / 60));
          const { car } = keyboard.input.read(1 / 60);
          const from = clock();
          game.update(1 / 60, car);
          mc.update(1 / 60);
          const stepped = clock() - from;
          if (game.phase === 'racing') out.step.push(stepped);
          now += 1000 / 60;
          if (n % every) continue;
          const t0 = clock();
          renderer.render(game.racers, { brake: car.brake }, game.hazards, null);
          const t1 = clock();
          settle();
          const t2 = clock();
          ui.update('keyboard');
          const t3 = clock();
          if (game.phase === 'racing') {
            out.draw.push(t1 - t0);
            out.card.push(t2 - t1);
            out.ui.push(t3 - t2);
            out.frame.push(t3 - t0 + stepped);
            out.calls = Math.max(out.calls, renderer.stats.calls);
            out.triangles = Math.max(out.triangles, renderer.stats.triangles);
          }
          if (n % (every * 40) === 0) await new Promise((next) => setTimeout(next));
        }
      } finally {
        delete performance.now;
        // It would think that time had gone back.
        renderer.lastFrame = null;
      }
      out.total = game.race.elapsed;
      return out;
    };

    /** What the graphics card has been sent, as far as the page can tell. */
    const held = () => {
      const seen = new Set();
      let bytes = 0;
      const add = (thing, size) => {
        if (!thing || seen.has(thing)) return;
        seen.add(thing);
        bytes += size;
      };
      renderer.scene.traverse((o) => {
        for (const a of Object.values(o.geometry?.attributes ?? {})) add(a, a.array.byteLength);
        if (o.geometry?.index) add(o.geometry.index, o.geometry.index.array.byteLength);
        for (const a of [o.instanceMatrix, o.instanceColor]) if (a) add(a, a.array.byteLength);
        for (const material of [o.material ?? []].flat()) {
          const values = [...Object.values(material), ...Object.values(material.uniforms ?? {}).map((u) => u.value)];
          // Four bytes a pixel, and a third more for the smaller copies.
          for (const t of values) if (t?.isTexture && t.image) add(t, (t.image.width ?? 0) * (t.image.height ?? 0) * 4 * (t.generateMipmaps ? 4 / 3 : 1));
        }
      });
      const { geometries, textures, programs } = renderer.stats;
      return { megabytes: bytes / 1e6, geometries, textures, programs };
    };
    // The cars are made in the first frame, which is not the venue's doing.
    for (let i = 0; i < 3; i++) renderer.render(m.racers.createRacers(elsewhere, GLIM, rivals));
    globalThis.__bench = { stops, elsewhere: { venue: elsewhere.def.id, variant: 'standard', track: elsewhere }, putUp, fly, race, held };
    return { card: gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER), stops: stops.map((s) => s.track.def.id) };
  }, { venue, variant, all, saved });

  console.log(`Drawn by ${card}, 1280x720${quality ? `, quality ${quality}` : ''}. Load of the machine ${loadavg()[0].toFixed(1)}. Milliseconds are half / 95 in 100 / 99 in 100 under.`);
  report.card = card;
  for (let round = 0; round < repeat; round++) {
    for (const [i, id] of stops.entries()) {
      const slices = await page.evaluate((i) => __bench.putUp(__bench.stops[i]), i);
      const flight = await page.evaluate((i) => __bench.fly(__bench.stops[i]), i);
      const race = await page.evaluate(([i, every]) => __bench.race(__bench.stops[i], every), [i, process.env.GPU ? 3 : 12]);
      const held = await page.evaluate(() => __bench.held());
      const mean = race.step.reduce((a, b) => a + b) / race.step.length;
      const row = {
        id, round, held,
        putUp: { total: slices.reduce((a, b) => a + b), frames: slices.length, longest: Math.max(...slices) },
        flight: { submit: spread(flight.submit), frame: spread(flight.frame), n: flight.frame.length, calls: flight.calls, triangles: flight.triangles },
        race: { step: mean, steps: race.step.length, draw: spread(race.draw), card: spread(race.card), ui: spread(race.ui), frame: spread(race.frame), n: race.frame.length, calls: race.calls, triangles: race.triangles, seconds: race.total },
      };
      report.bench.push(row);
      console.log(`\n${id}`);
      console.log(`  put up   ${row.putUp.total.toFixed(0)} ms over ${row.putUp.frames} frames, the longest ${row.putUp.longest.toFixed(0)} ms`);
      console.log(`  flight   a frame ${show(row.flight.frame)} (sending it ${show(row.flight.submit)}), ${row.flight.n} views; at most ${flight.calls} draw calls, ${flight.triangles} triangles`);
      console.log(`  race     a frame ${show(row.race.frame)}: drawing ${show(row.race.draw)}, card ${show(row.race.card)}, screen ${show(row.race.ui)}, ${row.race.n} frames; at most ${race.calls} draw calls, ${race.triangles} triangles`);
      console.log(`           a step ${mean.toFixed(3)} ms on average, over ${race.step.length}`);
      console.log(`  held     ${held.megabytes.toFixed(1)} MB on the card, ${held.geometries} geometries, ${held.textures} textures, ${held.programs} shaders`);
      over(`${id}, draw calls`, Math.max(flight.calls, race.calls), BUDGETS.calls);
      over(`${id}, triangles`, Math.max(flight.triangles, race.triangles), BUDGETS.triangles);
      over(`${id}, megabytes on the card`, held.megabytes, BUDGETS.megabytes);
      if (process.env.GPU && !noTimes) over(`${id}, longest frame while it is put up`, row.putUp.longest, BUDGETS.venueTaskMs);
    }
  }

  // The first few leave behind what is only made once.
  const TEN = 10;
  const states = [];
  for (let i = 0; i <= TEN + stops.length; i++) {
    await page.evaluate(async (i) => void (await __bench.putUp(__bench.stops.length > 1 ? __bench.stops[i % __bench.stops.length] : i % 2 ? __bench.elsewhere ?? __bench.stops[0] : __bench.stops[0])), i);
    states.push({ ...(await page.evaluate(() => __bench.held())), heap: await heap() });
  }
  const [first, last] = [states[stops.length], states.at(-1)];
  report.switches = { first, last };
  const list = ({ megabytes, geometries, textures, programs, heap }) => `${megabytes.toFixed(1)} MB on the card, ${geometries} geometries, ${textures} textures, ${programs} shaders, ${heap.toFixed(1)} MB of heap`;
  console.log(`\nTen changes of venue: from ${list(first)}\n                      to ${list(last)}`);
  over('megabytes on the card after ten changes of venue', last.megabytes, BUDGETS.megabytes);
  for (const kind of ['textures', 'programs', 'geometries']) over(`${kind} after ten changes of venue`, last[kind], Math.max(first[kind], ...states.slice(0, stops.length + 1).map((s) => s[kind])));

  const heaps = [];
  for (let i = 0; i < 4; i++) {
    await page.evaluate(([i, every]) => void __bench.race(__bench.stops[i], every).then(() => (globalThis.__over = true)), [0, 60]);
    await page.waitForFunction(() => globalThis.__over, null, { timeout: 300_000 });
    await page.evaluate(() => (globalThis.__over = false));
    heaps.push(await heap());
  }
  report.heaps = heaps;
  console.log(`Heap after each of four races at ${stops[0]}: ${heaps.map((h) => h.toFixed(1)).join(' ')} MB`);
  over('megabytes more of heap a race, over the last three', (heaps[3] - heaps[0]) / 3, BUDGETS.heapPerRace);
  await page.close();
  await server.close();
}

/** The built game, as somebody gets it. */
async function game() {
  await build({ root, logLevel: 'error' });
  const server = await preview({ root, preview: { port: 0 }, logLevel: 'silent' });
  const url = server.resolvedUrls.local[0];
  const open = async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    watch(page);
    await page.addInitScript((saved) => {
      if (saved) localStorage['rouge-racer:options'] = saved;
      const log = (globalThis.__long = []);
      new PerformanceObserver((list) => log.push(...list.getEntries().map((e) => ({ at: e.startTime, ms: e.duration })))).observe({ type: 'longtask', buffered: true });
      const phases = (globalThis.__phases = []);
      new MutationObserver(() => {
        const phase = document.getElementById('ui')?.dataset.phase;
        if (phase && phases.at(-1)?.phase !== phase) phases.push({ phase, at: performance.now() });
        if (globalThis.__title || !document.querySelector('#ui[data-phase=title]')) return;
        requestAnimationFrame(() => (globalThis.__title ??= performance.now()));
      }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-phase'] });
    }, saved);
    await page.goto(url);
    await page.waitForFunction(() => globalThis.__title);
    return page;
  };
  const titles = [];
  let page = null;
  for (let i = 0; i < 5; i++) {
    await page?.close();
    page = await open();
    titles.push(await page.evaluate(() => globalThis.__title));
  }
  console.log(`\nThe built game: the title is up after ${titles.map((t) => t.toFixed(0)).join(', ')} ms`);

  const reach = (name) => page.waitForSelector(`#ui[data-phase=${name}]`, { state: 'attached', timeout: 120_000 });
  await page.waitForTimeout(2000);
  await page.keyboard.press('Enter');
  await reach('select');
  await page.waitForTimeout(500);
  await page.keyboard.press('Enter');
  await reach('venue');
  await page.waitForTimeout(1500);
  const changes = [];
  const change = async (key, round) => {
    const from = await page.evaluate(() => performance.now());
    await page.keyboard.press(key);
    await page.waitForTimeout(process.env.GPU ? 1500 : 4000);
    const { name, tasks } = await page.evaluate((from) => ({
      name: [...document.querySelectorAll('.rr-stop.rr-picked .rr-stop-name, .rr-variant.rr-picked .rr-variant-name')].map((e) => e.textContent).join(' '),
      tasks: globalThis.__long.filter((t) => t.at >= from - 1).map((t) => t.ms),
    }), from);
    changes.push({ round, name, longest: Math.max(0, ...tasks), blocked: tasks.reduce((a, b) => a + b, 0), tasks: tasks.length });
  };
  const VENUES = 4;
  for (let round = 0; round < Math.max(2, repeat); round++) {
    for (let v = 0; v < VENUES; v++) {
      await change('ArrowRight', round);
      const variants = await page.evaluate(() => document.querySelectorAll('.rr-variant').length);
      for (let k = 1; k < Math.min(4, variants || 4); k++) await change('ArrowDown', round);
    }
  }
  console.log('Longest task of the main thread on each change of venue, first and later visits (0 is under 50 ms):');
  for (const name of new Set(changes.map((c) => c.name))) {
    const mine = changes.filter((c) => c.name === name);
    console.log(`  ${name.padEnd(32)} ${mine.map((c) => c.longest.toFixed(0).padStart(4)).join(' ')} ms`);
  }
  if (!noTimes && process.env.GPU) over('longest task on a change of venue', Math.max(...changes.map((c) => c.longest)), BUDGETS.venueTaskMs);

  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Performance.enable');
  await page.keyboard.press('Enter');
  await reach('racing');
  await page.keyboard.down('ArrowUp');
  const costs = [];
  const counters = async () => {
    const { metrics } = await cdp.send('Performance.getMetrics');
    const of = Object.fromEntries(metrics.map((m) => [m.name, m.value]));
    return { ...of, frames: await page.evaluate(() => new Promise((next) => requestAnimationFrame((t) => next(t)))) };
  };
  for (let i = 0; i < Math.max(3, repeat); i++) {
    const a = await counters();
    const frames = page.evaluate(() => new Promise((done) => {
      const times = [];
      const tick = (t) => (times.push(t), times.at(-1) - times[0] > 5000 ? done(times) : requestAnimationFrame(tick));
      requestAnimationFrame(tick);
    }));
    const times = await frames;
    const b = await counters();
    const gaps = times.slice(1).map((t, k) => t - times[k]);
    const per = (name) => ((b[name] - a[name]) * 1000) / gaps.length;
    costs.push({ script: per('ScriptDuration'), style: per('RecalcStyleDuration'), layout: per('LayoutDuration'), task: per('TaskDuration'), gaps: spread(gaps), n: gaps.length });
  }
  console.log('Five seconds of a race, a few times, milliseconds of the main thread a frame:');
  for (const c of costs) console.log(`  script ${c.script.toFixed(2)}, style ${c.style.toFixed(2)}, layout ${c.layout.toFixed(2)}, everything ${c.task.toFixed(2)}; from one frame to the next ${show(c.gaps)}, ${c.n} frames`);
  const stretches = await page.evaluate(() => globalThis.__phases.map(({ phase, at }, i, all) => {
    const to = all[i + 1]?.at ?? performance.now();
    const tasks = globalThis.__long.filter((t) => t.at + t.ms > at && t.at < to).map((t) => t.ms);
    return { phase, longest: Math.max(0, ...tasks) };
  }));
  console.log(`Longest task in each phase (0 is under 50 ms): ${stretches.map((s) => `${s.phase} ${s.longest.toFixed(0)}`).join(', ')}`);
  report.game = { titles, changes, costs, stretches };
  await page.close();
  await server.close();
}

if (only !== 'game') await bench();
if (only !== 'bench') await game();
await browser.close();
if (json) writeFileSync(json, JSON.stringify(report));
if (problems.length) {
  console.error(`\nOver budget, or broken:\n${problems.join('\n')}`);
  process.exit(1);
}
console.log('\nWithin the budget.');
