// Plays the Music Videos on the dev server in headless Chrome, with a bot at the wheel and in real time (about three minutes):
// `node scripts/video.mjs [shotDir] [--stage video-1|video-2] [--bot perfect|keen|sloppy|idle] [--size WxH] [--calm] [--no-sound]`
// Takes a picture of the title card, three points of each stage, a bend and the grade, and reports how far apart the song, by the clock
// of the sound card, and the stage were on every frame. Fails if they are over 50 ms apart for more than one frame in twenty, where
// frames are quick enough to tell, if the song had to be started again, or if the grade is not one for that bot.
// --calm asks for reduced flashing. --no-sound has a browser that never allows any. GPU=1 draws on the real graphics card.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const args = process.argv.slice(2);
const flag = (name) => args.includes(name) && args.splice(args.indexOf(name), 1).length > 0;
const option = (name, otherwise) => (args.includes(name) ? args.splice(args.indexOf(name), 2)[1] : otherwise);
const [calm, silent] = [flag('--calm'), flag('--no-sound')];
const [stage, bot, size] = [option('--stage'), option('--bot', 'perfect'), option('--size', '960x540')];
const shotDir = args[0] ?? 'shots';
mkdirSync(shotDir, { recursive: true });
const [width, height] = size.split('x').map(Number);
const WANTED = { perfect: ['S'], keen: ['S', 'A'], sloppy: ['A', 'B'], idle: ['C'] };
/** Seconds, on average. */
const QUICK = 0.05;

const server = await (await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error' })).listen();
const browser = await chromium.launch({ channel: 'chrome', args: process.env.GPU ? ['--use-angle=gl', '--ignore-gpu-blocklist', '--enable-gpu'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const problems = [];

for (const id of stage ? [stage] : ['video-1', 'video-2']) {
  const page = await browser.newPage({ viewport: { width, height } });
  page.on('pageerror', (e) => problems.push(`page error: ${e}`));
  page.on('console', (m) => m.type() === 'error' && problems.push(`console: ${m.text()}`));
  await page.addInitScript(({ calm, silent }) => {
    localStorage['rouge-racer:videos'] = '{"video-1":"C","video-2":"C"}';
    if (calm) localStorage['rouge-racer:options'] = '{"reducedFlashing":true,"timing":0}';
    if (silent) {
      window.AudioContext = class extends AudioContext {
        get state() { return 'suspended'; }
        resume() { return new Promise(() => {}); }
      };
    }
  }, { calm, silent });
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForFunction(() => globalThis.__game);
  await page.click('body', { position: { x: 5, y: 5 } });
  await page.waitForTimeout(1500);
  await page.evaluate(async ({ id, bot }) => {
    const { BonusBot, BONUS_BOTS } = await import('/src/dev/bonus-bot.ts');
    const { __game: game, __audio: audio } = globalThis;
    const driver = new BonusBot(BONUS_BOTS[bot]);
    const log = (globalThis.__log = { off: [], frames: [], jumps: 0 });
    // The game polls pads exactly once per simulation step.
    navigator.getGamepads = () => {
      const way = game.phase === 'bonus' && game.bonus && !game.bonus.result ? driver.update(game.bonus) : 0;
      const buttons = Array.from({ length: 17 }, (_, i) => ({ value: Number((i === 14 && way < 0) || (i === 15 && way > 0)), pressed: (i === 14 && way < 0) || (i === 15 && way > 0) }));
      return [{ mapping: 'standard', axes: [0, 0, 0, 0], buttons }];
    };
    let last = 0;
    let from = null;
    const watch = (t) => {
      const { bonus } = game;
      // After the game's own frame, as this was asked for after that.
      if (game.phase === 'bonus' && bonus && !bonus.result && bonus.time > 2) {
        log.frames.push((t - last) / 1000);
        if (audio.songTime !== null) log.off.push(audio.songTime - bonus.time);
        if (from !== null && audio.songFrom !== from) log.jumps++;
        from = audio.songFrom;
      }
      last = t;
      requestAnimationFrame(watch);
    };
    requestAnimationFrame(watch);
    game.playVideo(id);
  }, { id, bot });
  const shot = (name) => page.screenshot({ path: join(shotDir, `${id}-${name}.png`) });
  const reach = (seconds) => page.waitForFunction((s) => globalThis.__game.bonus.time >= s || globalThis.__game.bonus.result, seconds, { timeout: 180_000, polling: 'raf' });
  await reach(-2.5);
  await shot('0-dissolve');
  await reach(-0.6);
  await shot('0-card');
  const { bend, drop, end } = await page.evaluate(() => {
    const { chart } = globalThis.__game.bonus.track;
    const at = (beat) => beat * chart.secondsPerBeat;
    return { bend: at((chart.holds[0].from + chart.holds[0].to) / 2), drop: at(chart.drop + 6), end: at(chart.beats) };
  });
  for (const [name, at] of [['1-early', 12], ['2-bend', bend], ['3-drop', drop], ['4-late', end - 8]].sort((a, b) => a[1] - b[1])) {
    await reach(at);
    await shot(name);
  }
  await reach(end);
  await page.waitForTimeout(3500);
  await shot('5-grade');
  const { grade, score, off, frames, jumps } = await page.evaluate(() => {
    const { bonus } = globalThis.__game;
    return { grade: bonus.result?.grade, score: bonus.score, ...globalThis.__log };
  });
  const mean = (v) => v.reduce((a, b) => a + b, 0) / v.length;
  const ms = (s) => `${(s * 1000).toFixed(1)} ms`;
  const frame = mean(frames);
  console.log(`${id}: ${bot} got ${grade}, ${(score.accuracy * 100).toFixed(1)}% (${score.perfect} perfect, ${score.good} good, ${score.miss} missed)`);
  console.log(`  ${frames.length} frames of ${ms(frame)} on average, ${ms(Math.max(...frames))} at worst`);
  if (!WANTED[bot].includes(grade)) problems.push(`${id}: ${bot} got ${grade}`);
  if (silent) {
    if (off.length) problems.push(`${id}: there was sound after all`);
  } else {
    const [half, sizes] = [Math.floor(off.length / 2), off.map(Math.abs).sort((a, b) => a - b)];
    const most = sizes[Math.floor(sizes.length * 0.95)];
    console.log(`  song ahead of stage by ${ms(mean(off))} on average (first half ${ms(mean(off.slice(0, half)))}, second ${ms(mean(off.slice(half)))}); 95% of ${off.length} frames within ${ms(most)}, the worst ${ms(sizes.at(-1))}; started again ${jumps} times`);
    if (frame < QUICK && (most > 0.05 || jumps > 0)) problems.push(`${id}: the song and the stage came apart`);
  }
  await page.close();
}
await browser.close();
await server.close();
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
