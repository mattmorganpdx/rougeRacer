// Lays the venue screen out with a full tour of stand-ins (src/dev/fake-tour.ts), in every shape of window, and checks that
// nothing on it runs into the MC cards, the edge of the window or each other: `node scripts/venue-screens.mjs [shotDir]`
// The title gets the same check, and so do the select screen, with everybody unlocked and with the Zingers not, and the screens of the tour,
// on the real one: what is said between stops, the hub, the three pages of its end and, with the results, the standings.
// `--select` or `--tour` for only those.
// The cards are filled with a line as long as the line bank allows. Then the same for the prompts of the results, which
// takes a minute more, because somebody has to run out of time first. `--no-results` leaves that out, and `--title` everything but the title.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { LOCKED, savedTour, TOURED } from './saved-tour.mjs';

const args = process.argv.slice(2);
const results = !args.includes('--no-results');
const titleOnly = args.includes('--title');
const tourOnly = args.includes('--tour');
const selectOnly = args.includes('--select');
const shotDir = args.find((a) => !a.startsWith('--')) ?? 'shots';
mkdirSync(shotDir, { recursive: true });

const SIZES = [[1920, 1080], [1280, 720], [960, 540], [854, 480], [800, 600], [1024, 768], [720, 405], [640, 480], [480, 270], [480, 360], [480, 640], [480, 854], [600, 800], [390, 844], [768, 1024]];
const LINE = 'Neon Boardwalk! Somebody told the seagulls about the chips!!';
const PLAYED = {
  'rouge-racer:driver': 'glim',
  'rouge-racer:venue-log': JSON.stringify({ 'neon-boardwalk': ['finish', 'win'], 'neon-boardwalk:reverse': ['finish'], 'fake-thin:night': ['finish'], 'fake-tall': ['finish', 'win'] }),
};

/** Adds the stand-ins to the tour, for whoever imports it. */
const fakeTour = {
  name: 'fake-tour',
  transform(code, id) {
    if (!id.endsWith('/src/track/tracks/index.ts')) return null;
    const list = /(export const venues\b[^=]*= \[)([^\]]*)\]/;
    if (!list.test(code)) throw new Error('The list of venues is not where it was');
    // Always the boardwalk and three more, however many there are by now.
    return `import { fakeVenues } from '/src/dev/fake-tour.ts';\n${code.replace(list, '$1neonBoardwalkVenue, ...fakeVenues]')}`;
  },
};
const server = await (await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error', plugins: [fakeTour] })).listen();
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const problems = [];

/** Records for `venue`, in the layout it has: the store drops any other. Those with help are of Time Attack. */
async function recordsFor(page, venue, variant, helped) {
  return page.evaluate(async ([venue, variant, helped]) => {
    const { venueTrack } = await import('/src/track/tracks/index.ts');
    const { def, length } = venueTrack(venue, variant);
    localStorage.setItem(`rouge-racer:${helped ? 'time-attack' : 'records'}:${def.id}`, JSON.stringify({ layout: `${Math.round(length)}m x${def.laps}`, bestLap: 58.21, bestTotal: 179.43, bestLapDriver: 'azure', bestTotalDriver: 'cortina', bestLapManual: true, bestTotalManual: true, bestLapHelped: helped, bestTotalHelped: helped, unaided: { bestLap: 59.87, bestTotal: 184.5, bestLapDriver: 'glim', bestTotalDriver: 'glim' } }));
    localStorage.setItem('rouge-racer:venue', def.id);
  }, [venue, variant, helped]);
}

const reach = (page, phase, timeout = 120_000) => page.waitForSelector(`#ui[data-phase=${phase}]`, { state: 'attached', timeout });

async function open(venue, variant, records, alone = false) {
  // Without motion everything is where it ends up.
  const page = await browser.newPage({ viewport: { width: 960, height: 540 }, reducedMotion: 'reduce' });
  page.on('pageerror', (e) => problems.push(`page error: ${e}`));
  await page.goto(server.resolvedUrls.local[0]);
  await page.evaluate((picks) => Object.assign(localStorage, picks), PLAYED);
  if (records) await recordsFor(page, venue, variant, alone);
  else await page.evaluate((id) => localStorage.setItem('rouge-racer:venue', id), variant === 'standard' ? venue : `${venue}:${variant}`);
  await page.reload();
  if (alone) await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(300);
  await page.keyboard.press('Enter');
  await reach(page, 'select');
  await page.keyboard.press('Enter');
  await reach(page, 'venue');
  return page;
}

/** What runs into what. `parts` must all keep clear of each other, of the MC cards and of the edge. */
const collisions = (page, parts, cards) =>
  page.evaluate(([parts, line, cards]) => {
    for (const card of cards ? document.querySelectorAll('.mc-card') : []) {
      card.classList.add('mc-up');
      const text = card.querySelector('.mc-text');
      [text.firstChild.data, text.querySelector('span').firstChild.data] = [line, ''];
    }
    // The longer of the two things it says; the next frame puts it back.
    for (const label of document.querySelectorAll('.rr-venue-foot .rr-prompt-main .rr-prompt-label')) label.firstChild.data = 'LOADING...';
    // The name of an MC stands out over the top of the card.
    const top = (n) => Math.min(...[n, ...n.querySelectorAll('.mc-name')].map((m) => m.getBoundingClientRect().top));
    const boxes = [...parts, ...(cards ? ['.mc-rex', '.mc-synthia'] : [])].flatMap((selector) =>
      [...document.querySelectorAll(selector)].filter((n) => n.getClientRects().length).map((n) => {
        const { left, right, bottom } = n.getBoundingClientRect();
        return { name: n.getAttribute('class'), r: { left, right, bottom, top: top(n) } };
      }));
    const found = boxes.filter(({ r }) => r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight).map(({ name }) => `${name} leaves the window`);
    boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => {
      const [x, y] = [Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top)];
      if (x > 1 && y > 1) found.push(`${a.name} and ${b.name} overlap by ${x.toFixed(0)}x${y.toFixed(0)}`);
    }));
    // Lettering that does not fit its box.
    // Up to a few pixels of the tail of a letter do no harm.
    const slack = (n) => 1 + parseFloat(getComputedStyle(n).fontSize) * 0.12;
    for (const n of document.querySelectorAll('.rr-pin, .rr-leg, .rr-hub-next, .rr-hub-rival, .rr-hub-rival-words, .rr-hub-taunt, .rr-tour-row, .rr-tour-table, .rr-end-champion, .rr-said-panel, .rr-history-board')) {
      if (n.getClientRects().length && (n.scrollWidth > n.clientWidth + 1 || n.scrollHeight > n.clientHeight + slack(n))) found.push(`${n.className} is ${n.scrollWidth - n.clientWidth}x${n.scrollHeight - n.clientHeight}px too small`);
    }
    for (const n of document.querySelectorAll('.rr-poster *, .rr-stop *')) {
      if (n.getClientRects().length && !n.childElementCount && !n.closest('svg') && n.scrollWidth > n.clientWidth + 1 && n.clientWidth) found.push(`${n.className} is ${n.scrollWidth - n.clientWidth}px too wide`);
    }
    for (const n of document.querySelectorAll('.rr-poster-words > *')) {
      if (n.offsetWidth > n.parentElement.clientWidth + 1) found.push(`${n.className} is wider than its column`);
    }
    return found;
  }, [parts, LINE, cards]);

/** `cards` are those of the MCs, which are away while a story is told. */
async function check(page, label, parts, cards = true) {
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(250);
    const found = await collisions(page, parts, cards);
    console.log(`${found.length ? 'FAIL' : 'ok  '}  ${label} at ${width}x${height}${found.map((f) => `\n        ${f}`).join('')}`);
    problems.push(...found.map((f) => `${label} at ${width}x${height}: ${f}`));
    await page.screenshot({ path: join(shotDir, `${label}-${width}x${height}.png`) });
  }
}

if (!tourOnly && !selectOnly) {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 }, reducedMotion: 'reduce' });
  await page.goto(server.resolvedUrls.local[0]);
  // With as much on the menu as there can be.
  const history = [{ driver: 'glim', difficulty: 'headliner', place: 1 }, { driver: 'cortina', difficulty: 'legend', place: 12 }];
  await page.evaluate((save) => localStorage.setItem('rouge-racer:career', save), JSON.stringify(savedTour(5, 'glim', { history })));
  await page.evaluate(() => localStorage.setItem('rouge-racer:videos', '{"video-1":"A","video-2":"B"}'));
  await page.reload();
  await reach(page, 'title');
  // Past the first idle remark.
  await page.waitForTimeout(9000);
  const parts = ['.rr-logo', '.rr-start', '.rr-controls', '.rr-tip', '.rr-title-best'];
  await check(page, 'title', parts);
  // The last on the menu but the options.
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(300);
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(300);
  await page.keyboard.press('Enter');
  await check(page, 'title-videos', parts);
  await page.close();
}

// The headline and the prompts are let overlap a little: they lean.
const SELECT = ['.rr-cast-row', '.rr-star', '.rr-stats'];
for (const [driver, history] of tourOnly || titleOnly ? [] : [[LOCKED[1], TOURED], ['cortina', []]]) {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 }, reducedMotion: 'reduce' });
  page.on('pageerror', (e) => problems.push(`page error: ${e}`));
  await page.goto(server.resolvedUrls.local[0]);
  await page.evaluate((picks) => Object.assign(localStorage, picks), { 'rouge-racer:driver': driver, 'rouge-racer:career': JSON.stringify({ current: null, history, begun: 1 }) });
  await page.reload();
  await page.keyboard.press('Enter');
  await reach(page, 'select');
  // Past the first idle remark.
  await page.waitForTimeout(9000);
  await check(page, `select-${driver}`, SELECT);
  await page.close();
}

/** The title with the tour so far on. Not with the stand-ins for the venues, which have taken the place of some it goes to. */
async function onTour(stops, driver, history = []) {
  const real = await (await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error' })).listen();
  const page = await browser.newPage({ viewport: { width: 960, height: 540 }, reducedMotion: 'reduce' });
  page.on('pageerror', (e) => problems.push(`page error: ${e}`));
  await page.goto(real.resolvedUrls.local[0]);
  await page.evaluate((save) => localStorage.setItem('rouge-racer:career', save), JSON.stringify(savedTour(stops, driver, { history })));
  await page.reload();
  await reach(page, 'title');
  return { page, stop: () => Promise.all([page.close(), real.close()]) };
}
const resume = async (page) => {
  await page.keyboard.press('Enter');
  await reach(page, 'tour');
};
const told = '.rr-story:not([hidden])';

if (!titleOnly && !selectOnly) {
  // The longest name of a stop and the longest exchange there are, with lines as long as they come.
  const { page, stop } = await onTour(10, 'glim', [{ driver: 'glim', difficulty: 'headliner', place: 1 }, { driver: 'cortina', difficulty: 'legend', place: 12 }]);
  for (let i = 0; i < 2; i++) {
    await page.keyboard.press('ArrowLeft');
    await page.waitForTimeout(500);
  }
  await page.keyboard.press('Enter');
  await check(page, 'history', ['.rr-history-board', '.rr-history .rr-prompt'], false);
  await page.keyboard.press('Enter');
  await page.waitForSelector('.rr-history', { state: 'hidden' });
  for (let i = 0; i < 2; i++) {
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(500);
  }
  await resume(page);
  await page.waitForSelector(told);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(9000);
  await page.evaluate(() => document.querySelectorAll('.rr-said-text').forEach((n) => (n.textContent = 'My list is forty things long! Same hair clips! Same walk! Same MUG! And more again, Rex')));
  await check(page, 'story', ['.rr-story .rr-tour-head', '.rr-said', '.rr-story-foot'], false);
  await page.keyboard.press('KeyN');
  await page.waitForTimeout(12_000);
  await check(page, 'hub', ['.rr-hub .rr-tour-head', '.rr-hub-bill', '.rr-hub .rr-tour-table', '.rr-hub .rr-prompt']);
  if (results) {
    await page.keyboard.press('Enter');
    await reach(page, 'results', 300_000);
    await page.waitForTimeout(3000);
    await page.keyboard.press('Enter');
    await page.waitForSelector('.rr-tally.rr-done');
    // Until the result has been talked over. What the stop was worth is on the edge of the board, so what counts is what is on the board.
    await page.waitForTimeout(20_000);
    await check(page, 'standings', ['.rr-results-head', '.rr-tally-list', '.rr-gain', '.rr-results .rr-prompt']);
  }
  await stop();
}
if (!titleOnly && !selectOnly) {
  const { page, stop } = await onTour(12, 'cortina');
  await resume(page);
  // The first tour to be finished: a livery and a band.
  await page.waitForSelector('.rr-tour-end .rr-prize + .rr-prize');
  await page.waitForTimeout(16_000);
  await check(page, 'end', ['.rr-tour-end .rr-results-head', '.rr-end-tale', '.rr-end-champion', '.rr-tour-end .rr-prize', '.rr-tour-end .rr-prompt']);
  await page.keyboard.press('Enter');
  await check(page, 'tables', ['.rr-tour-end .rr-tour-table', '.rr-end-band', '.rr-tour-end .rr-prompt']);
  await page.keyboard.press('Enter');
  await check(page, 'credits', ['.rr-credits', '.rr-tour-end .rr-prompt']);
  await stop();
}

const SCREEN = ['.rr-tour-head', '.rr-stop', '.rr-poster', '.rr-venue-foot .rr-prompt'];
// Time Attack, with records that were set with help and those without below them, the ghosts, and somebody who runs out of time against one.
if (!titleOnly && !tourOnly && !selectOnly) {
  const page = await open('neon-boardwalk', 'extended', true, true);
  await page.waitForTimeout(9000);
  await page.evaluate(() => (document.querySelector('.rr-venue-foot .rr-prompts .rr-prompt-label').firstChild.data = 'GHOST: MY BEST LAP'));
  await check(page, 'time-attack', SCREEN);
  await page.keyboard.press('KeyT');
  await page.waitForSelector('.rr-ghosts:not([hidden])');
  await check(page, 'ghosts', ['.rr-ghosts-head', '.rr-ghosts-list', '.rr-ghosts-share', '.rr-ghosts-foot .rr-prompt'], false);
  if (results) {
    await page.keyboard.press('Escape');
    await page.waitForSelector('.rr-ghosts', { state: 'hidden' });
    await page.keyboard.press('Enter');
    await reach(page, 'results', 300_000);
    await page.waitForTimeout(9000);
    await check(page, 'time-attack-results', ['.rr-results-head', '.rr-results .rr-board', '.rr-results .rr-prompt']);
    await page.keyboard.press('KeyC');
    await reach(page, 'replay');
    await check(page, 'replay', ['.rr-replay-tag', '.rr-replay-time', '.rr-replay-bar', '.rr-replay .rr-prompt'], false);
  }
  await page.close();
}
for (const [venue, variant, records] of titleOnly || tourOnly || selectOnly ? [] : [['neon-boardwalk', 'standard', true], ['fake-compact', 'extended', false], ['fake-thin', 'reverse', true], ['fake-tall', 'night', true]]) {
  const page = await open(venue, variant, records);
  // Until the introduction is over, or the MCs would type over the lines put on their cards.
  await page.waitForTimeout(9000);
  await check(page, `${venue}-${variant}`, SCREEN);
  if (venue === 'fake-tall' && results) {
    await page.keyboard.press('Enter');
    await reach(page, 'results', 300_000);
    await check(page, 'results', ['.rr-results-head', '.rr-results .rr-field', '.rr-results .rr-board', '.rr-results .rr-prompt']);
    await page.keyboard.press('KeyN');
    await reach(page, 'venue');
    const stop = await page.textContent('.rr-stop.rr-picked .rr-stop-name');
    if (stop !== 'NEON BOARDWALK') problems.push(`next venue after the last: ${stop}`);
  }
  await page.close();
}
await browser.close();
await server.close();
if (problems.length) {
  console.error(`\n${problems.length} problems`);
  process.exit(1);
}
console.log(`\nAll clear. Screenshots in ${shotDir}`);
