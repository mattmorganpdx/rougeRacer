// Time Attack and the replays, a bot at the wheel: `node scripts/ghost-screens.mjs <outDir> [WxH] [--venue id] [--variant v] [--as id] [--calm] [--shapes] [--replay]`
// On the dev server, faster than real time: the title, the venue screen and the ghosts over it, the grid, the ghost alongside at several moments of a
// race, the split at a checkpoint, the results, and every kind of camera of the replay. --replay has only those, of a race in the full field.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { venueArgs } from './venue-args.mjs';

const { args, venue = 'neon-boardwalk', variant } = venueArgs();
const flag = (name) => args.includes(name) && args.splice(args.indexOf(name), 1).length > 0;
const [calm, shapes, field] = ['--calm', '--shapes', '--replay'].map(flag);
const driver = args.includes('--as') ? args.splice(args.indexOf('--as'), 2)[1] : 'glim';
const [out = 'shots', size = '960x540'] = args;
const [width, height] = size.split('x').map(Number);
mkdirSync(out, { recursive: true });

const vite = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error' });
await vite.listen();
const browser = await chromium.launch({ channel: 'chrome', args: process.env.GPU ? ['--use-angle=gl'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width, height } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
// The page without the game, which is put together below with a clock of its own.
await page.route('**/src/main.ts', (r) => r.fulfill({ contentType: 'text/javascript', body: '' }));
await page.route('**/favicon.ico', (r) => r.fulfill({ status: 204 }));
await page.goto(vite.resolvedUrls.local[0]);
await page.addStyleTag({ content: '.rr-banner.rr-flash { animation: none !important; opacity: 1; }' });
await page.evaluate(async ({ venue, variant, driver, calm, shapes }) => {
  const load = (paths) => Promise.all(paths.map((p) => import(`/src/${p}.ts`)));
  const [{ Options }, { Input }, { Game }, { EventBus }, { ROSTER }, { GhostDesk }] = await load(['core/options', 'core/input', 'core/game', 'core/events', 'race/roster', 'core/ghosts']);
  const [{ Renderer }, { loadTheme }, { GameUi }, { McDirector }, { Bot, PROFILES }, { BotKeyboard }] = await load(['render/renderer', 'render/themes/index', 'ui/ui', 'mc/director', 'dev/bot', 'dev/bot-keys']);
  await load(['render/ghost-car', 'render/tv-camera', 'ui/ghost-screen', 'render/tricks/index']);
  const STEP = 1 / 60;
  const bus = new EventBus();
  const options = new Options(null, { reducedFlashing: calm, colourSafe: shapes }, bus);
  const id = variant === 'standard' ? venue : `${venue}:${variant}`;
  const game = new Game({ roster: ROSTER, bus, options, unlocks: [], track: id, pick: driver });
  await loadTheme(game.track.def.theme);
  const desk = new GhostDesk(bus, null, ROSTER, game.venues);
  while (!desk.isReady(venue)) await new Promise((on) => setTimeout(on, 20));
  game.attachGhosts(desk);
  const root = document.getElementById('ui');
  const renderer = new Renderer(document.getElementById('game'), game.track, bus, options);
  const ui = new GameUi(bus, root, game, { unlocked: true, cue() {}, setCredits() {} }, options, new Input());
  ui.attachGhosts(desk);
  const mc = new McDirector(bus, root, { venue, variant, laps: game.track.def.laps, total: 9 }, () => ui.full);
  root.dataset.phase = 'title';
  bus.on('phase', ({ phase }) => (root.dataset.phase = phase));
  const keyboard = new BotKeyboard();
  let bot;
  const step = () => {
    if (bot && game.phase === 'racing') keyboard.press(bot.update(game.car, STEP));
    game.update(STEP, keyboard.input.read(STEP).car);
    mc.update(STEP);
  };
  const frame = async () => {
    renderer.render(game.racers, undefined, game.hazards, game.bonus, game.ghost);
    ui.update('keyboard');
    await new Promise(requestAnimationFrame);
  };
  const splits = [];
  bus.on('split', (e) => splits.push(e));
  Object.assign(window, {
    game, ui, desk, options, splits,
    drive: (profile, seed = 1) => (bot = new Bot(game.track, game.player.spec, { ...PROFILES[profile], seed }, driver)),
    /** The last second of it is drawn. */
    run: async (seconds) => {
      const steps = Math.round(seconds / STEP);
      for (let i = 0; i < steps; i++) {
        step();
        if (steps - i < 60 && i % 3 === 0) await frame();
      }
      await frame();
    },
    until: async (when) => {
      const done = new Function(`return ${when}`);
      for (let i = 0; i < 60 * 400 && !done(); i++) step();
      return done();
    },
  });
}, { venue, variant, driver, calm, shapes });

const shot = async (name) => {
  const path = join(out, `${name}.png`);
  await page.screenshot({ path });
  console.log(`wrote ${path}`);
};
const run = (seconds) => page.evaluate((s) => window.run(s), seconds);
const until = (when) => page.evaluate((w) => window.until(w), when);
const act = (what) => page.evaluate((w) => new Function(w)(), what);

if (!field) {
  await run(1);
  await shot('ghost-0-title');
  await act("game.openSelect('timeAttack'); game.openVenue()");
  await run(4);
  await shot('ghost-1-venue');
  await act('ui.openGhosts()');
  await run(0.5);
  await shot('ghost-2-ghosts');
  await act('ui.back()');
  await run(0.5);
  await act('game.start()');
  await run(3);
  await shot('ghost-3-grid');
  await until("game.phase === 'racing'");
  await act("drive('clean', 3)");
  for (const [i, seconds] of [2.5, 6, 9, 14].entries()) {
    await run(seconds);
    await shot(`ghost-4-race-${i}`);
  }
  await until("splits.length > (window.seen ?? (window.seen = splits.length))");
  await run(0.4);
  await shot('ghost-5-split');
  await until('game.race.lap === 2');
  await run(0.5);
  await shot('ghost-5-split-lap');
  await until("game.phase === 'results'");
  await run(3);
  // What is stamped on goes by the clock on the wall.
  await page.waitForTimeout(3500);
  await shot('ghost-6-results');
  console.log(await page.evaluate(() => JSON.stringify({ outcome: game.lastGhost, splits: splits.map((s) => s.seconds.toFixed(2)).join(' ') })));
  // Again, against that, which is about as quick.
  await act("desk.choose('race'); game.retry()");
  await until("game.phase === 'racing'");
  await act("drive('clean', 5)");
  for (const [i, ahead] of [5, 1.5, 7, 3].entries()) {
    const near = await page.evaluate(([w]) => window.until(w), [`game.race.lap > ${i > 1 ? 1 : 0} && game.race.elapsed > ${6 + i * 14} && game.ghost && Math.abs(game.ghost.car.progress - game.car.progress - ${ahead}) < 0.6 || game.phase === 'results'`]);
    if (!near || (await page.evaluate(() => game.phase)) === 'results') break;
    await run(0.05);
    await shot(`ghost-7-alongside-${i}`);
  }
  await until("game.phase === 'results'");
  await run(1);
} else {
  await act("game.openSelect(); game.openVenue(); game.start()");
  await until("game.phase === 'racing'");
  await act("drive('clean', 1)");
  await until("game.phase === 'results'");
  await run(3);
  await shot('replay-0-results');
}
await run(0.6);
await act('game.watchReplay()');
if ((await page.evaluate(() => game.phase)) !== 'replay') errors.push('no replay');
for (let i = 0; i < 12; i++) {
  await run(i === 0 ? 2.5 : 3.7);
  await shot(`replay-${String(i + 1).padStart(2, '0')}`);
}
await act("options.cycle('replayCamera')");
await run(1.5);
await shot('replay-chase');
await act('game.skipReplay(400)');
await run(2);
await shot('replay-end');
await browser.close();
await vite.close();
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
