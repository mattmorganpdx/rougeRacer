// Headless smoke shot of the built game: `pnpm shot [out.png] [seconds] [keys] [phase] [WxH] [query] [driver] [transmission] [livery]`
// --venue <id> and --variant standard|reverse|night|extended, anywhere among those, say where. Default Neon Boardwalk, standard.
// keys: comma-separated KeyboardEvent codes held for the whole run, e.g. ArrowUp,ArrowRight
// --tour N (0 to 12) or --tour cut has a tour under way with N stops behind it, or cut short: phase `tour` is then its hub, or
// with all 12 done or a cut its closing screen, and later phases are those of the next stop. Without it, `tour` is a new one.
// phase `bonus` is the Music Video after the fourth stop of a tour, or with --tour 8 the one after the eighth. scripts/video.mjs has more of those.
// story: what is said before that stop, which --tour N otherwise skips; --pages 2 for the third exchange. standings: the second page of its results. tables | credits: the pages after the ending.
// --places 1,4,... has the player come in there at the stops of that tour.
// phase: title | select | venue | tour | bonus | countdown | racing (default) | paused | results. Keys go down, and seconds count, from the moment it begins.
// results is the time-up version: the car waits on the grid until the clock runs out, which takes over half a minute.
// WxH: viewport, default 960x540
// driver: who to be, by id, default glim
// transmission: automatic (default) | manual
// --quality high (default) | medium | low | auto. By itself the game would find software rendering too slow for high.
// livery: house (default) | tour | encore, as if already earned. To see a locked one, hold ArrowDown on select instead.
// query: dev-only URL switches, e.g. "view=0.4&fx=drift" (see src/render/debug.ts)
import { chromium } from 'playwright-core';
import { createServer, preview } from 'vite';
import { LOCKED, savedTour, TOURED } from './saved-tour.mjs';
import { venueArgs } from './venue-args.mjs';

const { args, venue = 'neon-boardwalk', variant } = venueArgs();
const tourAt = args.indexOf('--tour');
const tourAsked = tourAt < 0 ? null : args.splice(tourAt, 2)[1];
const placesAt = args.indexOf('--places');
const places = placesAt < 0 ? undefined : args.splice(placesAt, 2)[1].split(',').map(Number);
const pagesAt = args.indexOf('--pages');
const turned = pagesAt < 0 ? 0 : Number(args.splice(pagesAt, 2)[1]);
const qualityAt = args.indexOf('--quality');
const quality = qualityAt < 0 ? 'high' : args.splice(qualityAt, 2)[1];
const [out = 'shot.png', seconds = '3', keys = 'ArrowUp', wanted = 'racing', size = '960x540', query = '', driver = 'glim', transmission = 'automatic', livery = 'house'] = args;
const tour = tourAsked ?? (wanted === 'bonus' ? 4 : null);
/** What is not a phase of its own: the one it is in, and the presses of Enter to get to it. */
const PAGES = { story: ['tour', 0], tables: ['tour', 1], credits: ['tour', 2], standings: ['results', 1] };
const [phase, pages] = PAGES[wanted] ?? [wanted, 0];
const [width, height] = size.split('x').map(Number);
// The switches are compiled out of the build, so those shots come from the dev server.
const server = query
  ? await (await createServer({ server: { port: 0, watch: null }, logLevel: 'error' })).listen()
  : await preview({ preview: { port: 0 }, logLevel: 'silent' });
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width, height } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
// Picked on an earlier visit, as far as the game knows.
await page.addInitScript((picks) => Object.assign(localStorage, picks), {
  'rouge-racer:options': JSON.stringify({ version: 2, quality, transmission }),
  'rouge-racer:driver': driver,
  'rouge-racer:venue': variant === 'standard' ? venue : `${venue}:${variant}`,
  'rouge-racer:liveries': JSON.stringify({ [driver]: { unlocked: [livery], worn: livery } }),
  // One of the Zingers takes a tour that is over and done with, by somebody else.
  'rouge-racer:career': JSON.stringify(tour !== null ? savedTour(tour, driver, { places, bonusDue: phase === 'bonus' }) : { history: LOCKED.includes(driver) ? TOURED : [] }),
});
await page.goto(query ? `${url}?${query}` : url);
await page.click('body');
const reach = (name) => page.waitForSelector(`#ui[data-phase=${name}]`, { state: 'attached', timeout: 300_000 });
/** Not there after the last stop. */
const skipStory = async () => {
  await page.waitForSelector('.rr-story:not([hidden]), .rr-tour-end:not([hidden])');
  await page.keyboard.press('KeyN');
  await page.waitForSelector('.rr-story', { state: 'hidden' });
};
if (tour !== null && phase !== 'title') {
  // Going on with it is first on the menu.
  await page.keyboard.press('Enter');
  if (phase !== 'bonus') {
    await reach('tour');
    if (wanted !== 'story') await skipStory();
    if (phase !== 'tour') await page.keyboard.press('Enter');
  }
} else if (phase === 'tour') {
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(100);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await reach('select');
  await page.keyboard.press('Enter');
  await reach('tour');
  if (wanted !== 'story') await skipStory();
} else if (phase !== 'title') {
  await page.keyboard.press('Enter');
  await reach('select');
  if (phase !== 'select') {
    await page.keyboard.press('Enter');
    await reach('venue');
    if (phase !== 'venue') await page.keyboard.press('Enter');
  }
}
if (phase === 'paused') {
  await reach('racing');
  await page.keyboard.press('Escape');
}
await reach(phase);
// The results take no presses at first.
if (phase === 'results' && pages) await page.waitForTimeout(3000);
for (let i = 0; i < pages + turned; i++) {
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
}
for (const k of keys.split(',').filter(Boolean)) await page.keyboard.down(k);
await page.waitForTimeout(Number(seconds) * 1000);
// Not with an MC in mid-sentence, where there is time.
if (phase === 'venue' || phase === 'tour') await page.waitForFunction(() => !document.querySelector('.mc-talking'), null, { timeout: 20_000 });
await page.screenshot({ path: out });
await browser.close();
await server.close();
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`wrote ${out}`);
