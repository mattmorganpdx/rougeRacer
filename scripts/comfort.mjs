// What the options and the touch controls do to every screen, in headless Chrome: `node scripts/comfort.mjs [shotDir] [--touch | --captions | --modes | --flash]`
// --touch lays out the race and every screen on phones and a tablet, both ways up. Fails if the controls, the HUD and the MC cards run into
//   each other or leave the screen, or if something to tap is too small for a finger or under something else.
// --captions has the MCs say the longest line there is, at each size of the captions, on phones and in windows of all kinds, in a race and in a
//   Music Video. Fails if that hides any of the player's car or of the road in front of it.
// --modes takes the same moments with each of the options that change the picture, and puts them next to each other: sheet-*.png.
// --flash measures how bright the picture is, HUD and all, frame by frame, through a Showtime and everything else that lights up, at every venue by day and
//   by night, and through both Music Videos, with reduced flashing, and fails if that lets through a jump or a flash; and at Neon Boardwalk and in the videos as it comes. The page is
//   given its time a sixtieth of a second at a go, so how long a frame takes to draw makes no difference. ONLY=laser-peak for less of it, CREW=6 at a time;
//   WHY=1 lists the frames that count, and SEE=7.1 keeps pictures of the moment so many seconds in (SPAN=0.5 of half a second either way).
// Without any of them it does all three, in about six minutes. GPU=1 draws on the real graphics card.
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { savedTour } from './saved-tour.mjs';

const args = process.argv.slice(2);
const asked = ['--touch', '--captions', '--modes', '--flash'].filter((part) => args.includes(part));
const does = (part) => asked.length === 0 || asked.includes(part);
const dir = args.find((a) => !a.startsWith('--')) ?? 'shots';
mkdirSync(dir, { recursive: true });

const server = await (await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error' })).listen();
const url = server.resolvedUrls.local[0];
const launch = () => chromium.launch({ channel: 'chrome', args: process.env.GPU ? ['--use-angle=gl'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const browser = await launch();
const problems = [];
const report = (label, found) => {
  console.log(`${found.length ? 'FAIL' : 'ok  '}  ${label}${found.map((f) => `\n        ${f}`).join('')}`);
  problems.push(...found.map((f) => `${label}: ${f}`));
};

/** Pages that are played with fingers. */
const phones = new WeakSet();

/** A page with these options, and whatever else is to be in the store. */
async function open({ size: [width, height], touch = false, options = {}, store = {}, motion = 'no-preference', script = () => {}, on = browser }) {
  const context = await on.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, reducedMotion: motion });
  const page = await context.newPage();
  page.setDefaultTimeout(300_000);
  if (touch) phones.add(page);
  page.on('pageerror', (e) => problems.push(`page error: ${e}`));
  await page.addInitScript((saved) => Object.assign(localStorage, saved), { 'rouge-racer:options': JSON.stringify({ version: 2, ...options }), ...store });
  await page.addInitScript(script);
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
async function toVenue(page, how = 'FREE RACE') {
  await hit(page, '.rr-menu-item', how);
  await reach(page, 'select');
  await hit(page, '.rr-select .rr-prompt-main .rr-prompt');
  await reach(page, 'venue');
  await page.waitForFunction(() => document.querySelector('.rr-venue-foot .rr-prompt-label')?.textContent === 'RACE!');
}
async function toRace(page, how, onTheWay = async () => {}) {
  await toVenue(page, how);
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

/** Both MCs up with a line as long as they come, for as long as nobody updates them, which nobody does in a pause. By touch Rex has had his say, as there is only room for one. */
const cardsUp = (page) =>
  page.evaluate(([line, touch]) => {
    for (const card of document.querySelectorAll('.mc-stage .mc-card')) {
      card.classList.add('mc-up');
      if (touch) card.classList.toggle('mc-done', card.classList.contains('mc-rex'));
      const text = card.querySelector('.mc-text');
      [text.firstChild.data, text.querySelector('span').firstChild.data] = [line, ''];
    }
  }, [LINE, phones.has(page)]);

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
    for (const [name, row] of [['how-to-play', 'HOW TO PLAY'], ['who-was-there', 'CREDITS']]) {
      await hit(page, '.rr-set', row);
      await see(page, name, ['.rr-settings-head', '.rr-reader', '.rr-settings .rr-prompt']);
      await hit(page, '.rr-settings .rr-prompt');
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

/**
 * How much the captions hide of what the player goes by, one MC talking and then the other after the first: parts of the car, and of the
 * middle of the road from just in front of it to where it is a few pixels wide.
 */
const hidden = (page) =>
  page.evaluate((line) => {
    const { __game: game, __renderer: { camera } } = globalThis;
    const { track } = game.bonus ?? game;
    const { car } = game.bonus?.racer ?? game;
    const onScreen = (x, y, z) => {
      const [v, p] = [camera.matrixWorldInverse.elements, camera.projectionMatrix.elements];
      const [a, b, c] = [0, 1, 2].map((i) => v[i] * x + v[i + 4] * y + v[i + 8] * z + v[i + 12]);
      return [((p[0] * a) / -c / 2 + 0.5) * innerWidth, (0.5 - (p[5] * b) / -c / 2) * innerHeight];
    };
    const points = [];
    for (const side of [-1, -0.5, 0, 0.5, 1]) for (const up of [0.1, 0.7, 1.3]) points.push(['car', ...onScreen(car.x + Math.cos(car.heading) * side, car.y + up, car.z - Math.sin(car.heading) * side)]);
    for (let ahead = 8; ahead <= 90; ahead += 4) {
      const { pos, right } = track.sampleAt(car.s + ahead);
      for (const side of [-3, 0, 3]) points.push(['road', ...onScreen(pos.x + right.x * side, pos.y + 0.1, pos.z + right.z * side)]);
    }
    const [rex, synthia] = ['rex', 'synthia'].map((who) => document.querySelector(`.mc-stage .mc-${who}`));
    const talk = (card, up, done) => {
      card.classList.toggle('mc-up', up);
      card.classList.toggle('mc-done', done);
      const text = card.querySelector('.mc-text');
      [text.firstChild.data, text.querySelector('span').firstChild.data] = [line, ''];
    };
    let worst = { car: 0, road: 0 };
    for (const [first, second] of [[true, false], [true, true]]) {
      talk(rex, first, second);
      talk(synthia, second, false);
      const boxes = [...document.querySelectorAll('.mc-stage :is(.mc-panel, .mc-face, .mc-name)')].filter((n) => getComputedStyle(n).visibility !== 'hidden' && n.getClientRects().length).map((n) => n.getBoundingClientRect());
      const count = (what) => points.filter(([of, x, y]) => of === what && boxes.some((b) => x > b.left && x < b.right && y > b.top && y < b.bottom)).length;
      worst = { car: Math.max(worst.car, count('car')), road: Math.max(worst.road, count('road')) };
    }
    return worst;
  }, LINE);

const WINDOWS = [[960, 540], [1280, 720], [1920, 1080], [2560, 1080], [640, 480], [760, 420], [600, 900], [420, 780]];

async function captions() {
  console.log('\nWhat the captions hide');
  const tour = { 'rouge-racer:career': JSON.stringify(savedTour(4, 'glim', { bonusDue: true })) };
  for (const [size, touch] of [...PHONES.map((s) => [s, true]), ...(process.env.SIZE ? [] : WINDOWS.map((s) => [s, false]))]) {
    await Promise.all(['normal', 'large', 'huge'].flatMap((captionSize) => [false, true].map(async (video) => {
      const page = await open({ size, touch, options: { captionSize, steeringAssist: 'strong', autoAccelerate: true, quality: 'low' }, store: video ? tour : {}, motion: 'reduce' });
      const name = `${captionSize} ${video ? 'in a Music Video' : 'in a race'} at ${size.join('x')}${touch ? ', by touch' : ''}`;
      if (video) {
        await hit(page, '.rr-menu-item', 'CONTINUE TOUR');
        await reach(page, 'bonus');
        await page.waitForFunction(() => Number(document.querySelector('.rr-video')?.dataset.beat) > 4);
      } else await toRace(page);
      const worst = { car: 0, road: 0 };
      for (let i = 0; i < 10; i++) {
        await page.waitForTimeout(1200);
        const now = await hidden(page);
        if (now.car + now.road > worst.car + worst.road || i === 0) await page.screenshot({ path: join(dir, `captions-${captionSize}-${video ? 'video' : 'race'}-${size.join('x')}${touch ? '-touch' : ''}.png`) });
        for (const what of ['car', 'road']) worst[what] = Math.max(worst[what], now[what]);
      }
      report(name, Object.entries(worst).filter(([, n]) => n > 0).map(([what, n]) => `hides ${n} points of the ${what}`));
      await page.context().close();
    })));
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

/** From here on time in the page only goes by when `tick` says so: that of the game and that of everything CSS moves, together. */
const stopClock = () => {
  let time = performance.now();
  let waiting = [];
  performance.now = () => time;
  const ask = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (then) => waiting.push(then);
  /** Of each animation there is, where it had got to. */
  const at = new Map();
  /** On by `ms`, `times` over. */
  window.__tick = (ms = 1000 / 60, times = 1) =>
    new Promise((done) =>
      ask(() => {
        for (let i = 0; i < times; i++) {
          time += ms;
          const due = waiting;
          waiting = [];
          for (const then of due) then(time);
          for (const animation of document.getAnimations()) {
            const from = at.get(animation) ?? 0;
            animation.pause();
            animation.currentTime = from + ms;
            at.set(animation, from + ms);
          }
        }
        done();
      }),
    );
};

/** Red, green and blue of every dot of a small PNG, as Chrome makes them. */
function readPng(png) {
  const chunks = [];
  let [width, height, dots] = [0, 0, 0];
  for (let i = 8; i < png.length; i += png.readUInt32BE(i) + 12) {
    const type = png.toString('latin1', i + 4, i + 8);
    const data = png.subarray(i + 8, i + 8 + png.readUInt32BE(i));
    if (type === 'IHDR') [width, height, dots] = [data.readUInt32BE(0), data.readUInt32BE(4), data[9] === 6 ? 4 : 3];
    if (type === 'IDAT') chunks.push(data);
  }
  const raw = inflateSync(Buffer.concat(chunks));
  const line = width * dots;
  const out = new Uint8Array(line * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (line + 1)];
    const [from, to] = [y * (line + 1) + 1, y * line];
    for (let x = 0; x < line; x++) {
      const left = x >= dots ? out[to + x - dots] : 0;
      const up = y > 0 ? out[to + x - line] : 0;
      let guess = 0;
      if (filter === 1) guess = left;
      else if (filter === 2) guess = up;
      else if (filter === 3) guess = (left + up) >> 1;
      else if (filter === 4) {
        const both = x >= dots && y > 0 ? out[to + x - line - dots] : 0;
        const [a, b, c] = [Math.abs(up - both), Math.abs(left - both), Math.abs(left + up - 2 * both)];
        guess = a <= b && a <= c ? left : b <= c ? up : both;
      }
      out[to + x] = raw[from + x] + guess;
    }
  }
  return { width, height, dots, out };
}

const LINEAR = Array.from({ length: 256 }, (_, v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));

/** How bright each of 32 by 18 parts of what the player sees is, HUD and all: the average of every dot, as what fades does so in a fine chequer. */
async function brightness(cdp) {
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true });
  const { width, height, dots, out } = readPng(Buffer.from(data, 'base64'));
  const [across, down] = [width / 32, height / 18];
  const cells = new Array(32 * 18).fill(0);
  for (let y = 0; y < height; y++) {
    const row = 32 * Math.floor(y / down);
    for (let x = 0; x < width; x++) {
      const at = (y * width + x) * dots;
      cells[row + Math.floor(x / across)] += 0.2126 * LINEAR[out[at]] + 0.7152 * LINEAR[out[at + 1]] + 0.0722 * LINEAR[out[at + 2]];
    }
  }
  return cells.map((sum) => sum / (across * down));
}

function judge(frames) {
  const mean = (cells) => cells.reduce((a, b) => a + b, 0) / cells.length;
  const means = frames.map(({ cells }) => mean(cells));
  let jump = 0;
  /** Seconds from the start at which the worst of each is. */
  const at = { jump: 0, flashes: 0 };
  frames.forEach(({ t }, i) => {
    for (let k = i - 1; k >= 0 && t - frames[k].t <= 100; k--) {
      const by = Math.abs(means[i] - means[k]);
      if (by > jump) [jump, at.jump] = [by, t / 1000];
    }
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
    return { up: up / cells.length, down: down / cells.length };
  });
  // Spread over a few frames it is still one. What counts is as much of the picture going the same way together, and then the other: of scenery that
  // goes by, some gets lighter and some darker all the time.
  let most = 0;
  frames.forEach(({ t }, i) => {
    let [count, last] = [0, 0];
    for (let k = i; k < frames.length && frames[k].t - t < 1000; k++) {
      const near = swings.slice(Math.max(0, k - 3), k + 1);
      const [up, down] = ['up', 'down'].map((way) => near.reduce((sum, swing) => sum + swing[way], 0));
      const way = Math.max(up, down) < FLASH.area ? 0 : up > down ? 1 : -1;
      if (way === 0 || way === last) continue;
      count++;
      last = way;
    }
    if (count / 2 > most) [most, at.flashes] = [count / 2, t / 1000];
  });
  if (process.env.WHY) console.log(means.map((m, i) => [(frames[i].t - frames[0].t).toFixed(0), m * 100, Math.max(swings[i].up, swings[i].down) * 100, i && (m - means[i - 1]) * 100]).filter(([, , s, d]) => s > 12 || Math.abs(d) > 3).map((r) => r.map((v) => Number(v).toFixed(0)).join('/')).join(' '));
  return { jump, flashes: most, at };
}

const SCREEN = [640, 360];

/** What there is to be startled by in a race: how to have it happen, and for how many seconds to look. Called with the clock stopped. */
const LIGHTS = {
  'the start': { from: 'countdown', seconds: 5.5 },
  'only driving': { seconds: 3 },
  'Showtime': {
    seconds: 4,
    begin: async (page, tick) => {
      await page.evaluate(() => Object.assign(globalThis.__game.car, { glam: 1 }));
      await tick(3);
      await page.keyboard.down('Space');
      await tick(3);
      await page.keyboard.up('Space');
    },
  },
  'a checkpoint': {
    // As long as there is anything of its light. After that it is scenery: sliding round the hairpin that follows at Laser Peak, trees and boards
    // that sweep past count as up to four flashes a second, with no light in it at all.
    seconds: 1.5,
    // Close to it as quick as can be.
    begin: (page) =>
      page.evaluate(async () => {
        const { __game: game, __tick } = globalThis;
        const gates = game.track.def.checkpoints.map((f) => f * game.track.length);
        for (let i = 0; i < 2000; i++) {
          const { s, speed } = game.car;
          if (gates.some((g) => g > s && g - s < Math.max(12, speed * 0.6))) return;
          await __tick(50);
        }
        throw new Error('never got to a checkpoint');
      }),
  },
  'the searchlight': {
    seconds: 2,
    begin: (page) =>
      page.evaluate(() => {
        const { __game: game } = globalThis;
        const { car } = game;
        const from = game.race.elapsed;
        const light = { id: 'light', advice: 'none', kind: 'spotlight', by: 'razz', target: 'glim', phase: 'active', get s() { return car.s; }, get lateral() { return car.lateral; }, halfWidth: 4, halfLength: 5, time: 1, decoyed: false };
        Object.defineProperty(game, 'hazards', { configurable: true, get: () => (game.race.elapsed < from + 1.2 ? [light] : []) });
      }),
  },
  'low on time, with a full meter': { seconds: 2.5, begin: (page) => page.evaluate(() => (Object.assign(globalThis.__game.car, { glam: 1 }), (globalThis.__game.race.clock = 9))) },
  'the ghost': { from: 'countdown', seconds: 7, how: 'TIME ATTACK' },
};

async function flashing() {
  console.log('\nBrightness of the whole picture with everything on it, at sixty frames a second: the largest change in a tenth of a second, and flashes in the worst second');
  const worst = {};
  const measure = async (page, what, mode, seconds, step = async () => {}) => {
    const cdp = await page.context().newCDPSession(page);
    const frames = [];
    for (let i = 0; i < seconds * 60; i++) {
      if ((await step()) === false) break;
      await page.evaluate(() => globalThis.__tick());
      frames.push({ t: (i * 1000) / 60, cells: await brightness(cdp) });
      if (Math.abs(i / 60 - Number(process.env.SEE)) < Number(process.env.SPAN ?? 0.05)) await page.screenshot({ path: join(dir, `flash-see-${mode}-${i}.png`.replace(/ /g, '-')) });
    }
    const now = await page.evaluate(() => ({ phase: globalThis.__game.phase, elapsed: globalThis.__game.race.elapsed }));
    if (now.phase !== 'racing' && now.phase !== 'bonus') problems.push(`${what}, ${mode}: it was measured in the phase ${now.phase}`);
    // To see that it was what it says.
    await page.screenshot({ path: join(dir, `flash-${what}-${mode}.png`.replace(/[ :,]+/g, '-')) });
    const { jump, flashes, at } = judge(frames);
    const line = `${what}, ${mode}: ${(jump * 100).toFixed(1)}% (${at.jump.toFixed(1)} s in), ${flashes} flashes (${at.flashes.toFixed(1)} s in)`;
    const light = what.split(': ').at(-1);
    const most = ((worst[mode] ??= {})[light] ??= { jump: 0, flashes: 0 });
    Object.assign(most, { jump: Math.max(most.jump, jump), flashes: Math.max(most.flashes, flashes) });
    if (mode === 'reduced') report(line, [...(jump > JUMP ? [`more than ${JUMP * 100}%`] : []), ...(flashes > FLASH.most ? [`more than ${FLASH.most}`] : [])]);
    else console.log(`      ${line}`);
  };
  /** Nobody hears the song, so the stage keeps its own time. */
  const silent = () => {
    window.AudioContext = class extends AudioContext {
      get state() { return 'suspended'; }
      resume() { return new Promise(() => {}); }
    };
  };
  const wanted = (name) => !process.env.ONLY || name.includes(process.env.ONLY);
  const jobs = [];
  for (const [mode, options] of [['as it comes', {}], ['reduced', { reducedFlashing: true }]]) {
    for (const venue of ['neon-boardwalk', 'galleria-loop', 'laser-peak', 'backlot-boulevard']) {
      for (const variant of ['standard', 'night']) {
        for (const [light, { from, seconds, begin, how }] of Object.entries(LIGHTS)) {
          const name = `${venue}, ${variant}: ${light}`;
          // As it comes only to compare with, which one place will do for.
          if (!wanted(name) || (mode !== 'reduced' && (venue !== 'neon-boardwalk' || variant !== 'standard'))) continue;
          jobs.push(async (on) => {
            const page = await open({ on, size: SCREEN, options: { steeringAssist: 'strong', autoAccelerate: true, quality: 'high', ...options }, store: { 'rouge-racer:venue': variant === 'standard' ? venue : `${venue}:${variant}` } });
            if (from) {
              await toVenue(page, how);
              await page.evaluate(stopClock);
              await page.locator('.rr-venues .rr-prompt-main .rr-prompt').first().evaluate((node) => node.click());
              // Past the driver's card, which is a cut and not a light.
              await page.evaluate(() => globalThis.__tick(1000 / 60, 60));
            } else {
              await toRace(page);
              await page.evaluate(stopClock);
              await page.evaluate(() => globalThis.__tick(1000 / 30, 100));
            }
            const at = await page.evaluate(() => [globalThis.__game.venue.id, globalThis.__game.variant].join());
            if (at !== [venue, variant].join()) problems.push(`${name} was at ${at}`);
            await begin?.(page, (times) => page.evaluate((n) => globalThis.__tick(1000 / 60, n), times));
            await measure(page, name, mode, seconds);
            await page.context().close();
          });
        }
      }
    }
    for (const id of ['video-1', 'video-2']) {
      const name = `Music Video: ${id}`;
      if (!wanted(name)) continue;
      jobs.push(async (on) => {
        const page = await open({ on, size: SCREEN, options: { quality: 'high', ...options }, store: { 'rouge-racer:videos': '{"video-1":"C","video-2":"C"}' }, script: silent });
        await page.evaluate(stopClock);
        await page.evaluate(async (id) => {
          const { BonusBot, BONUS_BOTS } = await import('/src/dev/bonus-bot.ts');
          const { __game: game } = globalThis;
          const driver = new BonusBot(BONUS_BOTS.keen);
          navigator.getGamepads = () => {
            const way = game.phase === 'bonus' && game.bonus && !game.bonus.result ? driver.update(game.bonus) : 0;
            return [{ mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ value: Number((i === 14 && way < 0) || (i === 15 && way > 0)), pressed: (i === 14 && way < 0) || (i === 15 && way > 0) })) }];
          };
          game.playVideo(id);
        }, id);
        // As long as there is any of it, and a little of the grade.
        let after = 0;
        await measure(page, name, mode, 120, async () => (await page.evaluate(() => globalThis.__game.bonus?.result != null)) && after++ > 90 ? false : undefined);
        await page.context().close();
      });
    }
  }
  const crew = Number(process.env.CREW ?? 6);
  await Promise.all(Array.from({ length: crew }, async () => {
    // A browser each: the pages of one share the thread that draws.
    const on = await launch();
    for (let job = jobs.shift(); job; job = jobs.shift()) await job(on);
    await on.close();
  }));
  for (const [mode, lights] of Object.entries(worst)) {
    console.log(`\nThe worst of each, ${mode}`);
    for (const [light, { jump, flashes }] of Object.entries(lights)) console.log(`      ${light}: ${(jump * 100).toFixed(1)}%, ${flashes} flashes`);
  }
}

if (does('--touch')) await touchLayouts();
if (does('--captions')) await captions();
if (does('--modes')) await modes();
if (does('--flash')) await flashing();
await browser.close();
await server.close();
if (problems.length) {
  console.error(`\n${problems.length} problems`);
  process.exit(1);
}
console.log(`\nAll clear. Screenshots in ${dir}`);
