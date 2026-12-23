// What the options and the touch controls do to every screen, in headless Chrome: `node scripts/comfort.mjs [shotDir] [--touch | --modes | --flash]`
// --touch lays out the race and every screen on phones and a tablet, both ways up. Fails if the controls, the HUD and the MC cards run into
//   each other or leave the screen, or if something to tap is too small for a finger or under something else.
// --modes takes the same moments with each of the options that change the picture, and puts them next to each other: sheet-*.png.
// --flash measures how bright the picture is, frame by frame, through a Showtime and everything else that lights up, as it comes and with
//   reduced flashing, and fails if that lets through a jump or a flash.
// Without any of them it does all three, in about six minutes. GPU=1 draws on the real graphics card.
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { savedTour } from './saved-tour.mjs';

const args = process.argv.slice(2);
const asked = ['--touch', '--modes', '--flash'].filter((part) => args.includes(part));
const does = (part) => asked.length === 0 || asked.includes(part);
const dir = args.find((a) => !a.startsWith('--')) ?? 'shots';
mkdirSync(dir, { recursive: true });

const server = await (await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error' })).listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({ channel: 'chrome', args: process.env.GPU ? ['--use-angle=gl'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const problems = [];
const report = (label, found) => {
  console.log(`${found.length ? 'FAIL' : 'ok  '}  ${label}${found.map((f) => `\n        ${f}`).join('')}`);
  problems.push(...found.map((f) => `${label}: ${f}`));
};

/** Pages that are played with fingers. */
const phones = new WeakSet();

/** A page with these options, and whatever else is to be in the store. */
async function open({ size: [width, height], touch = false, options = {}, store = {}, motion = 'no-preference' }) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, reducedMotion: motion });
  const page = await context.newPage();
  if (touch) phones.add(page);
  page.on('pageerror', (e) => problems.push(`page error: ${e}`));
  await page.addInitScript((saved) => Object.assign(localStorage, saved), { 'rouge-racer:options': JSON.stringify({ version: 2, ...options }), ...store });
  await page.goto(url);
  await reach(page, 'title');
  await page.waitForSelector('.rr-settings', { state: 'attached' });
  await page.waitForSelector('.rr-touch', { state: 'attached' });
  return page;
}
const reach = (page, phase, timeout = 300_000) => page.waitForSelector(`#ui[data-phase=${phase}]`, { state: 'attached', timeout });
/** By finger or by mouse, whichever the page has. */
const hit = async (page, selector, hasText) => {
  const node = page.locator(`${selector}:visible`, hasText ? { hasText } : {}).first();
  await (phones.has(page) ? node.tap() : node.click());
  await page.waitForTimeout(350);
};
async function toRace(page, how = 'FREE RACE', onTheWay = async () => {}) {
  await hit(page, '.rr-menu-item', how);
  await reach(page, 'select');
  await hit(page, '.rr-select .rr-prompt-main .rr-prompt');
  await reach(page, 'venue');
  await page.waitForFunction(() => document.querySelector('.rr-venue-foot .rr-prompt-label')?.textContent === 'RACE!');
  await onTheWay();
  await hit(page, '.rr-venues .rr-prompt-main .rr-prompt');
  await reach(page, 'racing');
}

const PHONES = process.env.SIZE ? [process.env.SIZE.split('x').map(Number)] : [[844, 390], [740, 360], [667, 375], [932, 430], [390, 844], [360, 740], [375, 667], [1024, 768], [768, 1024]];
const LINE = 'Neon Boardwalk! Somebody told the seagulls about the chips!!';
/** Pixels two things may share: they lean, and what is measured is the box around them. */
const LEAN = 5;
/** Least size of something to tap, with what it takes in beyond its edges. */
const FINGER = 34;

/** Both MCs up with a line as long as they come, for as long as nobody updates them, which nobody does in a pause. */
const cardsUp = (page) =>
  page.evaluate((line) => {
    for (const card of document.querySelectorAll('.mc-stage .mc-card')) {
      card.classList.add('mc-up');
      const text = card.querySelector('.mc-text');
      [text.firstChild.data, text.querySelector('span').firstChild.data] = [line, ''];
    }
  }, LINE);

const collisions = (page, parts, lean = LEAN) =>
  page.evaluate(([parts, lean]) => {
    const boxes = parts.flatMap((selector) =>
      [...document.querySelectorAll(selector)].filter((n) => n.getClientRects().length && getComputedStyle(n).visibility !== 'hidden').map((n) => {
        const { left, right, bottom, top } = n.getBoundingClientRect();
        const name = n.querySelector('.mc-name')?.getBoundingClientRect().top ?? top;
        return { name: `${n.getAttribute('class')} ${n.tagName === 'BUTTON' ? n.textContent.slice(0, 12) : ''}`, left, right, bottom, top: Math.min(top, name) };
      }));
    const found = boxes.filter((b) => b.left < -lean || b.top < -lean || b.right > innerWidth + lean || b.bottom > innerHeight + lean).map(({ name }) => `${name} leaves the screen`);
    boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => {
      const [x, y] = [Math.min(a.right, b.right) - Math.max(a.left, b.left), Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)];
      if (x > lean && y > lean) found.push(`${a.name} and ${b.name} overlap by ${x.toFixed(0)}x${y.toFixed(0)}`);
    }));
    return found;
  }, [parts, lean]);

/** Everything there is to tap: whether it is big enough, and whether a finger on the middle of it gets to it. */
const tappable = (page) =>
  page.evaluate((least) => {
    const found = [];
    for (const node of document.querySelectorAll('.rr-ui button, .rr-set')) {
      if (!node.getClientRects().length || node.disabled || getComputedStyle(node).visibility === 'hidden' || node.closest('.rr-touch')) continue;
      // Of a list that scrolls, what is in view.
      const list = node.closest('.rr-settings-pages')?.getBoundingClientRect();
      const { left, top, width, height } = node.getBoundingClientRect();
      const [x, y] = [left + width / 2, top + height / 2];
      if (list && (y < list.top || y > list.bottom)) continue;
      const beyond = -2 * (parseFloat(getComputedStyle(node, '::after').top) || 0);
      const extra = getComputedStyle(node, '::after').content === 'none' ? 0 : Math.max(0, beyond);
      const name = `${node.className} "${node.textContent.slice(0, 20)}"`;
      if (width + extra < least || height + extra < least) found.push(`${name} is ${width.toFixed(0)}x${height.toFixed(0)}`);
      const top1 = document.elementFromPoint(x, y);
      if (!node.contains(top1)) found.push(`${name} is under ${top1?.className ?? 'the edge'}`);
    }
    return found;
  }, FINGER);

async function touchLayouts() {
  console.log('Fingers');
  const HUD = ['.rr-place', '.rr-tower-row', '.rr-clock', '.rr-speed', '.rr-gear', '.rr-lap', '.rr-side .rr-map', '.rr-glam-tube', '.rr-touch-pause', '.rr-touch-pad', '.mc-stage .mc-card'];
  const TITLE = ['.rr-logo', '.rr-menu-item', '.rr-title-best'];
  const tour = (stops, more) => ({ 'rouge-racer:career': JSON.stringify(savedTour(stops, 'glim', more)) });
  for (const size of PHONES) {
    const at = size.join('x');
    const see = async (page, label, parts) => {
      report(`${label} at ${at}`, [...(parts ? await collisions(page, parts) : []), ...(await tappable(page))]);
      await page.screenshot({ path: join(dir, `touch-${label}-${at}.png`) });
    };
    const page = await open({ size, touch: true, options: { transmission: 'manual' }, store: { 'rouge-racer:tricks': 'on' }, motion: 'reduce' });
    await see(page, 'title', TITLE);
    await hit(page, '.rr-menu-item', 'OPTIONS');
    for (const name of ['SOUND', 'PICTURE', 'READING', 'DRIVING', 'CONTROLS', 'GAME']) {
      await hit(page, '.rr-settings-tab', name);
      await see(page, `options-${name.toLowerCase()}`, ['.rr-settings-head', '.rr-settings-pages', '.rr-settings-help', '.rr-settings .rr-prompt', '.rr-preview-hud']);
    }
    await hit(page, '.rr-settings .rr-prompt');
    await hit(page, '.rr-menu-item', 'FREE RACE');
    await reach(page, 'select');
    await page.waitForTimeout(800);
    await see(page, 'select', ['.rr-cast-row', '.rr-star', '.rr-stats', '.rr-select .rr-prompt']);
    await hit(page, '.rr-select .rr-prompt-main .rr-prompt');
    await reach(page, 'venue');
    await page.waitForFunction(() => document.querySelector('.rr-venue-foot .rr-prompt-label')?.textContent === 'RACE!');
    await see(page, 'venue', ['.rr-venues .rr-headline', '.rr-stop', '.rr-poster', '.rr-venues .rr-prompt']);
    await hit(page, '.rr-venues .rr-prompt-main .rr-prompt');
    await reach(page, 'racing');
    await page.waitForTimeout(1500);
    // Longer than a frame, so that the lines are not typed over before they are measured.
    for (const layout of ['buttons', 'drag']) {
      if (layout === 'drag') await page.evaluate(() => (document.querySelector('.rr-touch').dataset.layout = 'wheel'));
      await cardsUp(page);
      report(`race, ${layout}, at ${at}`, await collisions(page, HUD));
      await page.screenshot({ path: join(dir, `touch-race-${layout}-${at}.png`) });
    }
    await page.locator('.rr-touch-pause').dispatchEvent('pointerdown', { pointerType: 'touch', pointerId: 5, bubbles: true });
    await reach(page, 'paused');
    await page.waitForTimeout(400);
    await see(page, 'paused', ['.rr-pause .rr-headline', '.rr-pause .rr-prompt', '.rr-pause .rr-field']);
    await page.evaluate(() => (globalThis.__game.race.clock = 0.2));
    await hit(page, '.rr-pause .rr-prompt', 'RESUME');
    await reach(page, 'results');
    await page.waitForTimeout(1500);
    await see(page, 'results', ['.rr-results-head', '.rr-results .rr-field', '.rr-results .rr-board', '.rr-results .rr-prompt']);
    await hit(page, '.rr-results .rr-prompt', 'REPLAY');
    await reach(page, 'replay');
    await see(page, 'replay', ['.rr-replay-tag', '.rr-replay-time', '.rr-replay-bar', '.rr-replay .rr-prompt']);
    await page.context().close();

    const alone = await open({ size, touch: true, motion: 'reduce' });
    await toRace(alone, 'TIME ATTACK', async () => {
      await see(alone, 'time-attack', ['.rr-venues .rr-headline', '.rr-stop', '.rr-poster', '.rr-venues .rr-prompt']);
      await hit(alone, '.rr-venues .rr-prompt', 'GHOST');
      await see(alone, 'ghosts', ['.rr-ghosts-head', '.rr-ghosts-list', '.rr-ghosts-share', '.rr-ghosts .rr-prompt']);
      await hit(alone, '.rr-ghosts .rr-prompt');
    });
    await alone.waitForTimeout(1500);
    await alone.evaluate(() => (document.querySelector('.rr-ghost > .rr-split').textContent = '+12.34'));
    await cardsUp(alone);
    report(`race with a ghost at ${at}`, await collisions(alone, [...HUD, '.rr-ghost']));
    await alone.screenshot({ path: join(dir, `touch-race-ghost-${at}.png`) });
    await alone.context().close();

    const touring = await open({ size, touch: true, store: tour(5, { history: [{ driver: 'glim', difficulty: 'headliner', place: 1 }] }), motion: 'reduce' });
    await see(touring, 'title-tour', TITLE);
    await hit(touring, '.rr-menu-item', 'TOUR HISTORY');
    await see(touring, 'history', ['.rr-history-board', '.rr-history .rr-prompt']);
    await hit(touring, '.rr-history .rr-prompt');
    await hit(touring, '.rr-menu-item', 'CONTINUE TOUR');
    await touring.waitForSelector('.rr-story:not([hidden])');
    await see(touring, 'story');
    await hit(touring, '.rr-story .rr-prompt', 'SKIP');
    await see(touring, 'hub', ['.rr-hub .rr-headline', '.rr-hub-bill', '.rr-hub .rr-tour-table', '.rr-hub .rr-prompt']);
    await touring.context().close();

    const over = await open({ size, touch: true, store: tour(12), motion: 'reduce' });
    await hit(over, '.rr-menu-item', 'CONTINUE TOUR');
    await over.waitForSelector('.rr-tour-end .rr-prize + .rr-prize');
    await see(over, 'end', ['.rr-tour-end .rr-results-head', '.rr-end-tale', '.rr-end-champion', '.rr-tour-end .rr-prize', '.rr-tour-end .rr-prompt']);
    await hit(over, '.rr-tour-end .rr-prompt');
    await see(over, 'tables', ['.rr-tour-end .rr-tour-table', '.rr-end-band', '.rr-tour-end .rr-prompt']);
    await hit(over, '.rr-tour-end .rr-prompt');
    await see(over, 'credits');
    await over.context().close();

    const video = await open({ size, touch: true, store: tour(4, { bonusDue: true }), motion: 'reduce' });
    await hit(video, '.rr-menu-item', 'CONTINUE TOUR');
    await reach(video, 'bonus');
    await video.waitForFunction(() => Number(document.querySelector('.rr-video')?.dataset.beat) > 6);
    await cardsUp(video);
    report(`Music Video at ${at}`, await collisions(video, ['.rr-video-song', '.rr-video-layer', '.rr-video-beats', '.rr-touch-pause', '.rr-touch-pad', '.mc-stage .mc-card']));
    await video.screenshot({ path: join(dir, `touch-video-${at}.png`) });
    await video.context().close();
  }
}

const MODES = {
  'as it comes': {},
  'reduced flashing': { reducedFlashing: true },
  'reduced motion': { reducedMotion: true },
  'high contrast': { highContrast: true },
  'large captions': { captionSize: 'large' },
  'huge captions, solid': { captionSize: 'huge', captionBackground: 1 },
  'shapes for colours': { colourSafe: true },
  'everything': { reducedFlashing: true, reducedMotion: true, highContrast: true, captionSize: 'huge', colourSafe: true },
};

/** Pictures in a grid with their names, as one. */
async function sheet(name, pictures, width) {
  const page = await browser.newPage({ viewport: { width: 2 * width + 30, height: 400 } });
  const cells = pictures.map(([label, file]) => `<figure><img src="data:image/png;base64,${readFileSync(file).toString('base64')}" width="${width}"><figcaption>${label}</figcaption></figure>`).join('');
  await page.setContent(`<style>body{margin:10px;display:grid;grid-template-columns:auto auto;gap:10px;background:#222;color:#fff;font:16px sans-serif}figure{margin:0}</style>${cells}`);
  await page.screenshot({ path: join(dir, `sheet-${name}.png`), fullPage: true });
  await page.close();
}

/** Low on time, in Showtime, with somebody close by and a word from each of the MCs. */
async function crisis(page) {
  await page.keyboard.down('ArrowUp');
  await page.waitForTimeout(3500);
  await page.evaluate(() => Object.assign(globalThis.__game.car, { glam: 1 }));
  await page.evaluate(() => (globalThis.__game.race.clock = 8.4));
  await page.keyboard.press('Space', { delay: 60 });
}

async function modes() {
  console.log('\nThe options side by side');
  const moments = { select: [], venue: [], race: [], paused: [] };
  await Promise.all(Object.entries(MODES).map(async ([label, options], i) => {
    const page = await open({ size: [960, 540], options, store: { 'rouge-racer:tricks': 'on' } });
    const keep = async (moment) => {
      const file = join(dir, `mode-${moment}-${i}.png`);
      await page.screenshot({ path: file });
      moments[moment][i] = [label, file];
    };
    await hit(page, '.rr-menu-item', 'FREE RACE');
    await reach(page, 'select');
    await page.waitForTimeout(9000);
    await cardsUp(page);
    await keep('select');
    await hit(page, '.rr-select .rr-prompt-main .rr-prompt');
    await reach(page, 'venue');
    await page.waitForTimeout(9000);
    await cardsUp(page);
    await keep('venue');
    await hit(page, '.rr-venues .rr-prompt-main .rr-prompt');
    await reach(page, 'racing');
    await crisis(page);
    await page.waitForTimeout(500);
    await cardsUp(page);
    await keep('race');
    await page.keyboard.press('Escape');
    await reach(page, 'paused');
    await page.waitForTimeout(300);
    await keep('paused');
    await page.context().close();
  }));
  for (const [moment, pictures] of Object.entries(moments)) await sheet(moment, pictures, 960);
}

/** Of the picture: how much its brightness (relative luminance, 0..1) may change in a tenth of a second, on average over the whole of it. */
const JUMP = 0.1;
/** A flash is up and down again, or the other way, by a tenth, on a quarter of the picture. More than three in a second is what WCAG 2.3.1 warns of. */
const FLASH = { by: 0.1, area: 0.25, most: 3 };

/** Notes how bright each of 32 by 18 parts of the picture is, on every frame, before anything else can be drawn. */
const watch = () => {
  const ask = window.requestAnimationFrame.bind(window);
  const seen = (window.__seen = []);
  // Five dots to a part each way, for its average.
  const small = Object.assign(document.createElement('canvas'), { width: 160, height: 90 });
  const pen = small.getContext('2d', { willReadFrequently: true });
  const linear = Array.from({ length: 256 }, (_, v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  window.requestAnimationFrame = (then) =>
    ask((t) => {
      then(t);
      const picture = document.getElementById('game');
      if (!window.__watching || !picture) return;
      pen.drawImage(picture, 0, 0, 160, 90);
      const { data } = pen.getImageData(0, 0, 160, 90);
      const cells = new Array(32 * 18).fill(0);
      for (let i = 0; i < 160 * 90; i++) {
        const part = Math.floor((i % 160) / 5) + 32 * Math.floor(i / 800);
        cells[part] += (0.2126 * linear[data[i * 4]] + 0.7152 * linear[data[i * 4 + 1]] + 0.0722 * linear[data[i * 4 + 2]]) / 25;
      }
      seen.push({ t, cells });
    });
};

function judge(frames) {
  const mean = (cells) => cells.reduce((a, b) => a + b, 0) / cells.length;
  const means = frames.map(({ cells }) => mean(cells));
  let jump = 0;
  frames.forEach(({ t }, i) => {
    for (let k = i - 1; k >= 0 && t - frames[k].t <= 100; k--) jump = Math.max(jump, Math.abs(means[i] - means[k]));
  });
  // Of each part, when it last turned: a change of a tenth one way after one the other way.
  const turns = frames[0].cells.map(() => ({ from: null, way: 0 }));
  const swings = frames.map(({ cells }) => {
    let [up, down] = [0, 0];
    cells.forEach((now, c) => {
      const turn = turns[c];
      turn.from ??= now;
      if (turn.way >= 0 && now > turn.from) turn.from = turn.way > 0 ? now : turn.from;
      if (turn.way <= 0 && now < turn.from) turn.from = turn.way < 0 ? now : turn.from;
      const by = now - turn.from;
      if (Math.abs(by) < FLASH.by || Math.min(now, turn.from) > 0.8) return;
      const way = Math.sign(by);
      if (way !== turn.way) way > 0 ? up++ : down++;
      Object.assign(turn, { from: now, way });
    });
    return Math.max(up, down) / cells.length;
  });
  // Spread over a few frames it is still one.
  let most = 0;
  frames.forEach(({ t }, i) => {
    let [count, last] = [0, -Infinity];
    for (let k = i; k < frames.length && frames[k].t - t < 1000; k++) {
      const near = frames.slice(Math.max(0, k - 3), k + 1).reduce((sum, _, j, all) => sum + swings[k - (all.length - 1 - j)], 0);
      if (near < FLASH.area || frames[k].t - last < 60) continue;
      count++;
      last = frames[k].t;
    }
    most = Math.max(most, count / 2);
  });
  if (process.env.WHY) console.log(means.map((m, i) => [(frames[i].t - frames[0].t).toFixed(0), m * 100, swings[i] * 100, i && (m - means[i - 1]) * 100]).filter(([, , s, d]) => s > 12 || Math.abs(d) > 3).map((r) => r.map((v) => Number(v).toFixed(0)).join('/')).join(' '));
  return { jump, flashes: most };
}

async function flashing() {
  console.log('\nBrightness: the largest change in a tenth of a second over the whole picture, and flashes in the worst second');
  const lights = {
    'only driving': (page) => page.waitForTimeout(3800),
    'Showtime': async (page) => {
      await page.evaluate(() => Object.assign(globalThis.__game.car, { glam: 1 }));
      await page.keyboard.press('Space', { delay: 60 });
      await page.waitForTimeout(3800);
    },
    'a checkpoint': async (page) => {
      await page.waitForFunction(() => globalThis.__game.race.clock > 60 || document.querySelector('.rr-bonus.rr-flash'), null, { timeout: 60_000 });
      await page.waitForTimeout(800);
    },
    'the searchlight': async (page) => {
      await page.evaluate(() => {
        const game = globalThis.__game;
        const { car } = game;
        const light = { id: 'light', advice: 'none', kind: 'spotlight', by: 'razz', target: 'glim', phase: 'active', get s() { return car.s; }, get lateral() { return car.lateral; }, halfWidth: 4, halfLength: 5, time: 1, decoyed: false };
        Object.defineProperty(game, 'hazards', { configurable: true, get: () => [light] });
      });
      await page.waitForTimeout(1200);
      await page.evaluate(() => delete globalThis.__game.hazards);
      await page.waitForTimeout(800);
    },
  };
  for (const [name, options] of [['as it comes', {}], ['reduced', { reducedFlashing: true }]]) {
    for (const [light, shine] of Object.entries(lights)) {
      const page = await open({ size: [960, 540], options: { steeringAssist: 'strong', quality: 'high', ...options } });
      await toRace(page);
      await page.evaluate(watch);
      await page.keyboard.down('ArrowUp');
      await page.waitForTimeout(3000);
      await page.evaluate(() => (window.__watching = true));
      await shine(page);
      const { jump, flashes } = judge(await page.evaluate(() => window.__seen));
      const line = `${light}, ${name}: ${(jump * 100).toFixed(1)}%, ${flashes} flashes`;
      if (name === 'reduced') report(line, [...(jump > JUMP ? [`more than ${JUMP * 100}%`] : []), ...(flashes > FLASH.most ? [`more than ${FLASH.most}`] : [])]);
      else console.log(`      ${line}`);
      await page.context().close();
    }
  }
}

if (does('--touch')) await touchLayouts();
if (does('--modes')) await modes();
if (does('--flash')) await flashing();
await browser.close();
await server.close();
if (problems.length) {
  console.error(`\n${problems.length} problems`);
  process.exit(1);
}
console.log(`\nAll clear. Screenshots in ${dir}`);
