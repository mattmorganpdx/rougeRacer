// Headless smoke shot of the built game: `pnpm shot [out.png] [seconds] [keys] [phase]`
// keys: comma-separated KeyboardEvent codes held for the whole run, e.g. ArrowUp,ArrowRight
// phase: title | countdown | racing (default). Keys go down, and seconds count, from the moment it begins.
import { chromium } from 'playwright-core';
import { preview } from 'vite';

const [out = 'shot.png', seconds = '3', keys = 'ArrowUp', phase = 'racing'] = process.argv.slice(2);
const server = await preview({ preview: { port: 0 }, logLevel: 'silent' });
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.goto(url);
await page.click('body');
if (phase !== 'title') await page.keyboard.press('Enter');
await page.waitForSelector(`#ui[data-phase=${phase}]`, { state: 'attached' });
for (const k of keys.split(',').filter(Boolean)) await page.keyboard.down(k);
await page.waitForTimeout(Number(seconds) * 1000);
await page.screenshot({ path: out });
await browser.close();
await server.close();
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`wrote ${out}`);
