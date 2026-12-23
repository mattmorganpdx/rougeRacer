// The dirty tricks as they come up in a race, a bot at the wheel: `node scripts/trick-screens.mjs <outDir> [WxH] [--as id] [--trick id] [--own] [--bot sloppy] [--night] [--calm]`
// Plays races on the dev server, faster than real time, until each trick has been done to the player, or with --own by them, and takes
// a picture in the middle of the warning, soon after it has struck, and of what came of it. --calm is with reduced flashing.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const args = process.argv.slice(2);
const flag = (name) => args.includes(name) && args.splice(args.indexOf(name), 1).length > 0;
const option = (name) => (args.includes(name) ? args.splice(args.indexOf(name), 2)[1] : undefined);
const [own, night, calm] = ['--own', '--night', '--calm'].map(flag);
const [driver = 'glim', only, profile = 'clean'] = ['--as', '--trick', '--bot'].map(option);
const [out = 'shots', size = '960x540'] = args;
const [width, height] = size.split('x').map(Number);
mkdirSync(out, { recursive: true });

const vite = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error' });
await vite.listen();
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width, height } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
// The page without the game, which is put together below with a clock of its own.
await page.route('**/src/main.ts', (r) => r.fulfill({ contentType: 'text/javascript', body: '' }));
await page.goto(vite.resolvedUrls.local[0]);
// Software rendering is slower than the race, and what flashes up for a moment would be gone again.
await page.addStyleTag({ content: '.rr-alert.rr-flash { animation: none !important; opacity: 1; }' });
const kinds = await page.evaluate(async ({ driver, profile, own, night, calm }) => {
  const load = (paths) => Promise.all(paths.map((p) => import(`/src/${p}.ts`)));
  const [{ Options }, { Input }] = await load(['core/options', 'core/input']);
  const [{ Game }, { EventBus }, { ROSTER, findDriver }, { GLAMOUR_PRIX }, { TRICKS, gadgetOf }] = await load(['core/game', 'core/events', 'race/roster', 'race/glamour-prix', 'race/tricks/index']);
  const [{ Renderer }, { loadTheme }, { GameUi }, { McDirector }, { Bot, PROFILES }, { BotKeyboard }] = await load(['render/renderer', 'render/themes/index', 'ui/ui', 'mc/director', 'dev/bot', 'dev/bot-keys']);
  const STEP = 1 / 60;
  const stop = { venue: 'neon-boardwalk', variant: night ? 'night' : 'standard', field: ROSTER.map((d) => d.id), tricks: 3 };
  const tour = { ...GLAMOUR_PRIX, legs: [{ ...GLAMOUR_PRIX.legs[1], stops: [stop] }] };
  const bus = new EventBus();
  const options = new Options(null, { reducedFlashing: calm, story: 'off' }, bus);
  const game = new Game({ roster: ROSTER, bus, tour, unlocks: [], track: night ? 'neon-boardwalk:night' : 'neon-boardwalk' });
  await loadTheme(game.track.def.theme);
  await import('/src/render/tricks/index.ts');
  const root = document.getElementById('ui');
  const renderer = new Renderer(document.getElementById('game'), game.track, bus, options);
  const ui = new GameUi(bus, root, game, { unlocked: true, cue() {}, setCredits() {} }, options, new Input());
  const mc = new McDirector(bus, root, { venue: 'neon-boardwalk', variant: stop.variant, laps: game.track.def.laps, total: 9 });
  bus.on('phase', ({ phase }) => (root.dataset.phase = phase));
  const keyboard = new BotKeyboard();
  let bot;
  const step = () => {
    if (bot && game.phase === 'racing') keyboard.press(bot.update(game.car, STEP, own ? game : { hazards: game.hazards, gadget: null }));
    game.update(STEP, keyboard.input.read(STEP).car);
    mc.update(STEP);
  };
  const frame = async () => {
    renderer.render(game.racers, undefined, game.hazards);
    ui.update('keyboard');
    await new Promise(requestAnimationFrame);
  };
  let seed = 0;
  const start = () => {
    if (game.phase === 'results') game.quit();
    if (game.phase === 'tour') game.quit();
    game.startTour(driver, 'headliner');
    game.nextStop();
    while (game.phase !== 'racing') step();
    bot = new Bot(game.track, game.player.spec, { ...PROFILES[profile], seed: ++seed, alert: seed % 2 }, driver);
  };
  /** On until `when` says so, from one race to the next. The last second of it is drawn. */
  let heard = [];
  bus.on('trick', (e) => heard.push({ ...e, type: e.phase }));
  bus.on('trickResult', (e) => heard.push({ ...e, type: e.result }));
  window.until = async (kind, type) => {
    for (let races = 0; races < 40; ) {
      if (game.phase !== 'racing') {
        start();
        races++;
      }
      heard = [];
      step();
      if (heard.some((e) => e.id === kind && (own ? e.by === driver : (e.target ?? e.who) === driver) && e.type === type)) return true;
    }
    return false;
  };
  window.run = async (seconds) => {
    for (let t = 0; t < seconds; t += STEP) {
      step();
      if (Math.round(t / STEP) % 3 === 0) await frame();
    }
    await frame();
  };
  const signature = gadgetOf(findDriver(driver), TRICKS);
  return own ? [signature] : Object.keys(TRICKS).filter((k) => !TRICKS[k].answers);
}, { driver, profile, own, night, calm });

for (const kind of kinds.filter((k) => !only || k === only)) {
  const answer = kind === 'synthia-encore' || kind === 'bouquet';
  for (const [name, type, after] of answer ? [['active', 'active', 1]] : [['warn', 'warn', 1.1], ['active', 'active', 1.2], ['hit', 'hit', 0.6], ['dodged', 'dodged', 0.6]].filter(([n]) => !own || n !== 'dodged')) {
    if (!(await page.evaluate(([k, t]) => window.until(k, t), [kind, type]))) {
      console.log(`${kind} ${name}: never came up`);
      continue;
    }
    await page.evaluate((s) => window.run(s), after);
    const path = join(out, `${own ? `${driver}-` : ''}${kind}-${name}.png`);
    await page.screenshot({ path });
    console.log(`wrote ${path}`);
  }
}
await browser.close();
await vite.close();
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
