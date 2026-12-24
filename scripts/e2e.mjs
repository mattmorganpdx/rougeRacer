// Plays the built game in headless Chrome, start to finish and, but for the whole tour, in real time (about forty minutes):
//   title -> select -> venue -> race as Glim -> results -> retry, abandoned -> title -> select -> venue, in reverse -> race as Rev
//   -> results -> next venue -> select -> venue -> race as Moxie in a manual -> time up -> title
// then the options: every page, what is remembered of them, and a key and a pad button given something else to do and driven with,
// then a race by touch from the title to the results, on a phone held sideways, and the start of one with real fingers on a phone held upright,
// then a race of Time Attack against the staff's ghost, watched again, and the ghost of it sent to somebody else as a code,
// then trouble from outside: the graphics card gone and back, another tab, another size and pixel ratio, and a browser that saves nothing,
// then the first stop of a tour, what is said before it, tricks and all, saved and gone on with after a reload, the second out of time,
// an encore, and giving up,
// then the Music Video after the fourth stop, paused half way, its reward on the tour, and once more from the title,
// then a whole tour, all twelve races and both Music Videos, at several times the speed, with one race left in the middle,
// then the end of another tour, by way of the credits, the drivers that finishing a tour unlocks, ten times round the tour on the venue
// screen, looking for leaks, a venue that is slow to arrive, and a race at each of the other venues, going from one to the next.
// `pnpm e2e [shotDir] [--venue id] [--variant v]`, or `--tour` for the whole tour and nothing else, or `--comfort` for the options and the race by touch, `--ghosts` for Time Attack, or `--trouble` for the trouble; by default at Neon Boardwalk, standard; the second race is always in reverse.
// With --venue it leaves out the leaks and what follows them (about sixteen minutes). The driving is recorded by the bots, faster than real time, and
// replayed step for step, first as key presses and then on a pretend gamepad, so lap times on screen must match the recording.
// BROWSER=firefox or webkit plays in Playwright's build of that instead of in Chrome (`node node_modules/playwright-core/cli.js install firefox webkit`), without the
// leaks, the race by touch and whatever else only Chrome can be asked for.
// Fails on any page error or surprise.
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import * as engines from 'playwright-core';
import { createServer, preview } from 'vite';
import { savedTour } from './saved-tour.mjs';
import { venueArgs } from './venue-args.mjs';

const { args, venue: only, variant, trackFrom } = venueArgs();
const flag = (name) => args.includes(name) && args.splice(args.indexOf(name), 1).length > 0;
const [tourOnly, comfortOnly, ghostsOnly, troubleOnly] = [flag('--tour'), flag('--comfort'), flag('--ghosts'), flag('--trouble')];
const shotDir = args[0] ?? 'shots';
mkdirSync(shotDir, { recursive: true });

const vite = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error' });
await vite.listen();
const { ordinal, formatTime, placeName } = await vite.ssrLoadModule('/src/ui/format.ts');
const { headline } = await vite.ssrLoadModule('/src/ui/view.ts');
const { FIELD_SIZE, ROSTER } = await vite.ssrLoadModule('/src/race/roster.ts');
const tracks = await vite.ssrLoadModule('/src/track/tracks/index.ts');
const tour = { ...(await vite.ssrLoadModule('/src/race/tour.ts')), ...(await vite.ssrLoadModule('/src/race/glamour-prix.ts')) };
const { STAGES } = await vite.ssrLoadModule('/src/bonus/index.ts');
const { VIDEO_SONGS } = await vite.ssrLoadModule('/src/audio/songs/videos.ts');
const { makeChart } = await vite.ssrLoadModule('/src/bonus/chart.ts');
const { rewardFor } = await vite.ssrLoadModule('/src/bonus/grade.ts');
const VIDEO = STAGES['video-1'];
const videoChart = makeChart(VIDEO, VIDEO_SONGS[VIDEO.song]);
const videoTitle = VIDEO.title.toUpperCase();
const track = trackFrom(tracks);
const venue = tracks.venues.find((v) => v.name === track.def.name);
const REVERSE = tracks.venueTrack(venue.id, 'reverse');
/** Where the rest of the tour is raced, in its order: every variant comes up somewhere. */
const TOUR = only || tourOnly || comfortOnly || ghostsOnly || troubleOnly ? [] : tracks.venues.slice(1).map(({ id }, i) => ({ id, variant: ['standard', 'night', 'extended'][i % 3] }));
const [GLIM, REV] = ['glim', 'rev'].map((id) => ROSTER.find((d) => d.id === id));

const server = await preview({ preview: { port: 0 }, logLevel: 'silent' });
const { BROWSER } = process.env;
const browser = BROWSER
  ? await engines[BROWSER].launch()
  : await engines.chromium.launch({ channel: 'chrome', args: process.env.GPU ? ['--use-angle=gl'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

/**
 * In the same field as the built game, or the first bump would throw the replay off. Recorded in the browser that will
 * replay it: Node's Math.sin and friends can differ from Chrome's in the last bit, enough to change a nine-car race.
 */
async function record() {
  const page = await browser.newPage();
  await page.goto(vite.resolvedUrls.local[0]);
  const reports = await page.evaluate(async ({ venue, variant, tour }) => {
    const paths = ['/src/dev/bot.ts', '/src/dev/playtest.ts', '/src/track/tracks/index.ts', '/src/race/roster.ts', '/src/dev/tour-run.ts'];
    const [{ PROFILES }, { playtest }, { venueTrack }, { findDriver, rivalsOf }, { playTour }] = await Promise.all(paths.map((p) => import(p)));
    const races = [['glim', PROFILES.clean, variant], ['rev', PROFILES.sloppy, 'reverse']];
    const here = races.map(([id, profile, v]) => playtest(venueTrack(venue, v), findDriver(id), profile, rivalsOf(id)));
    const [stop] = playTour({ profile: 'clean', driver: 'glim', difficulty: 'headliner', seed: 0, races: 1 }).races;
    return [stop, ...here, ...tour.map((stop) => playtest(venueTrack(stop.id, stop.variant), findDriver('glim'), PROFILES.clean, rivalsOf('glim')))];
  }, { venue: venue.id, variant, tour: TOUR });
  await page.close();
  return reports;
}
const [firstStop, clean, sloppy, ...onTour] = tourOnly || ghostsOnly || troubleOnly ? [] : await record();

const problems = [];
/** Software rendering grumbles, and so does a card that has been taken away on purpose. The rest is Firefox and WebKit being wordier than Chrome. */
const EXPECTED = /GPU stall|GL Driver|CONTEXT_LOST_WEBGL|WebGL context was lost|BiquadFilterNode channel count|WEBGL_multi_draw|orientation sensor is deprecated|preloaded using link preload/;

/** Firefox reports every download that a reload breaks off. */
const brokenOff = (text) => BROWSER === 'firefox' && /Navigated away from page|did not load; trying again|Loading failed for the module/.test(text);

/** `phone` is the size of one, which has fingers for a mouse. */
async function openGame({ soundNeedsKey = false, phone = null, blocked = false } = {}) {
  const page = await browser.newPage(phone ? { viewport: phone, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 960, height: 540 } });
  page.on('pageerror', (e) => problems.push(`page error: ${e}`));
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !EXPECTED.test(m.text()) && !brokenOff(m.text()) && problems.push(`console: ${m.text()}`));

  await page.addInitScript(() => {
    // In the order of `KEYS` in src/dev/bot-keys.ts.
    const CODES = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'KeyE', 'KeyQ', 'KeyF'];
    const BUTTONS = [14, 15, 7, 6, 1, 5, 4, 3];
    const ZONES = ['left', 'right', 'throttle', 'brake', 'showtime', 'shiftUp', 'shiftDown', 'trick'];
    /** A finger for each, on the middle of what it presses. */
    const finger = (i, on) => {
      const zone = document.querySelector(`[data-zone=${ZONES[i]}]`);
      const { x, y, width, height } = zone.getBoundingClientRect();
      zone.dispatchEvent(new PointerEvent(on ? 'pointerdown' : 'pointerup', { pointerId: 100 + i, pointerType: 'touch', clientX: x + width / 2, clientY: y + height / 2, bubbles: true, cancelable: true }));
    };
    const phase = () => document.getElementById('ui')?.dataset.phase;
    const e2e = (window.__e2e = {
      /** Keys to hold on each step of the race, and how. */
      drive: { keys: [], device: 'keyboard' },
      step: 0,
      /** Simulation steps since the page loaded, in any phase. */
      polls: 0,
      /** Pad buttons to tap on the next step. */
      taps: [],
      /** `{ step, button }` to tap on exactly that step of the race; asking from outside lands some steps late. */
      tapAt: null,
      pausedAt: null,
      /** The chart of a bonus stage to play, going by the beat on screen, as somebody with the sound off would. */
      chart: null,
      /** How many times as fast as it should the game sees time go by. */
      speed: 1,
      captions: [],
      frames: 0,
      worstFrame: 0,
      audio: { state: () => 'none', peak: 0, chorus: 0 },
    });

    // The game polls pads exactly once per simulation step, which makes this the place to press buttons in step with it.
    let held = 0;
    let last = '';
    /** Which way to steer in a bonus stage: from where the car has been sent to where the next gate is, a tap at a time. */
    const video = { lane: 0, tap: 0, way: 0 };
    const playVideo = () => {
      const beat = Number(document.querySelector('.rr-video')?.dataset.beat ?? -9);
      if (beat < 0) Object.assign(video, { lane: 0, tap: 0 });
      const bend = e2e.chart.holds.find((h) => beat >= h.from && beat < h.to);
      if (bend) {
        Object.assign(video, { lane: 0, tap: 8, way: 0 });
        return bend.side;
      }
      if (video.tap > 0) return video.tap-- > 3 ? video.way : 0;
      const gate = e2e.chart.gates.find((g) => g.beat > beat);
      const next = e2e.chart.holds.find((h) => h.from > beat);
      if (!gate || gate.lane === video.lane || (next && gate.beat > next.from)) return 0;
      video.way = Math.sign(gate.lane - video.lane);
      Object.assign(video, { lane: video.lane + video.way, tap: 6 });
      return video.way;
    };
    navigator.getGamepads = () => {
      e2e.polls++;
      const now = phase();
      if (now === 'racing' && last === 'countdown') e2e.step = 0;
      last = now;
      if (now === 'racing' && e2e.tapAt && e2e.step >= e2e.tapAt.step) {
        e2e.taps.push(e2e.tapAt.button);
        e2e.pausedAt = e2e.step;
        e2e.tapAt = null;
      }
      const taps = e2e.taps.splice(0);
      // Pausing takes effect before that step's physics, and resuming does too.
      const pause = taps.includes(9);
      const driving = now === 'racing' ? !pause : now === 'paused' && pause;
      const bits = driving ? (e2e.drive.keys[e2e.step++] ?? 0) : now === 'racing' || now === 'paused' ? held : 0;
      const buttons = Array.from({ length: 17 }, (_, i) => ({ value: taps.includes(i) ? 1 : 0, pressed: taps.includes(i) }));
      if (now === 'bonus' && e2e.chart) {
        const way = playVideo();
        for (const [i, on] of [[14, way < 0], [15, way > 0]]) if (on) buttons[i] = { value: 1, pressed: true };
        return [{ mapping: 'standard', axes: [0, 0, 0, 0], buttons }];
      }
      const keyboard = e2e.drive.device === 'keyboard';
      const touch = e2e.drive.device === 'touch';
      for (let i = 0; i < CODES.length; i++) {
        const on = (bits >> i) & 1;
        if (keyboard && on !== ((held >> i) & 1)) window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: CODES[i] }));
        if (touch && on !== ((held >> i) & 1)) finger(i, on);
        if (!keyboard && !touch && on) buttons[BUTTONS[i]] = { value: 1, pressed: true };
      }
      held = bits;
      return keyboard || touch ? [] : [{ mapping: 'standard', axes: [0, 0, 0, 0], buttons }];
    };

    // The game goes by the time it is given with each frame, and makes up for a quarter of a second at most.
    const ask = window.requestAnimationFrame.bind(window);
    let [real, seen] = [performance.now(), performance.now()];
    window.requestAnimationFrame = (then) =>
      ask((t) => {
        if (t > real) [real, seen] = [t, seen + (t - real) * e2e.speed];
        then(seen);
      });

    let previous = 0;
    const count = (t) => {
      e2e.frames++;
      if (previous) e2e.worstFrame = Math.max(e2e.worstFrame, t - previous);
      previous = t;
      requestAnimationFrame(count);
    };
    requestAnimationFrame(count);

    document.addEventListener('DOMContentLoaded', () => {
      new MutationObserver(() => {
        const text = document.querySelector('.mc-live')?.textContent;
        if (text && e2e.captions.at(-1)?.text !== text) e2e.captions.push({ phase: phase(), step: e2e.step, text });
      }).observe(document.getElementById('ui'), { subtree: true, childList: true, characterData: true });
    });

    // Listen to what reaches the speakers.
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (to, ...rest) {
      if (to === this.context.destination) {
        const meter = this.context.createAnalyser();
        meter.fftSize = 32768;
        const samples = new Float32Array(meter.fftSize);
        connect.call(this, meter);
        e2e.audio.state = () => this.context.state;
        e2e.audio.context = this.context;
        setInterval(() => {
          meter.getFloatTimeDomainData(samples);
          for (const v of samples) e2e.audio.peak = Math.max(e2e.audio.peak, Math.abs(v));
        }, 600);
      }
      return connect.call(this, to, ...rest);
    };
    const target = AudioParam.prototype.setTargetAtTime;
    AudioParam.prototype.setTargetAtTime = function (value, at, constant) {
      // Only the chorus layer coming in uses this time constant.
      if (value === 1 && constant === 0.015) e2e.audio.chorus++;
      return target.call(this, value, at, constant);
    };
  });
  if (blocked) {
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('The operation is insecure.', 'SecurityError'); } });
    });
  }
  if (soundNeedsKey) {
    // Playwright's own calls count as user gestures, so a browser that refuses sound has to be acted out.
    await page.addInitScript(() => {
      let allowed = false;
      window.addEventListener('keydown', () => (allowed = true), true);
      window.AudioContext = class extends AudioContext {
        get state() {
          return allowed ? super.state : 'suspended';
        }
        resume() {
          return allowed ? super.resume() : new Promise(() => {});
        }
      };
    });
  }
  await page.goto(server.resolvedUrls.local[0]);
  return page;
}
let page = await openGame({ soundNeedsKey: true });

const expect = (what, actual, wanted) => {
  const ok = typeof wanted === 'function' ? wanted(actual) : actual === wanted;
  console.log(`${ok ? 'ok  ' : 'FAIL'}  ${what}: ${JSON.stringify(actual)}`);
  if (!ok) problems.push(`${what}: got ${JSON.stringify(actual)}${typeof wanted === 'function' ? '' : `, wanted ${JSON.stringify(wanted)}`}`);
};
const shot = (name) => page.screenshot({ path: join(shotDir, `${name}.png`) });
const phase = () => page.evaluate(() => document.getElementById('ui').dataset.phase);
/** Seconds to wait for anything at all: next to nothing on a quiet machine, but it may not be one. */
const PATIENCE = 60;
const reach = (name, seconds = PATIENCE) => page.waitForSelector(`#ui[data-phase=${name}]`, { state: 'attached', timeout: Math.max(seconds, PATIENCE) * 1000 });
const until = (fn, arg, seconds = 300) => page.waitForFunction(fn, arg, { timeout: Math.max(seconds, PATIENCE) * 1000, polling: 30 });
const atStep = (n) => until((n) => window.__e2e.step >= n || document.getElementById('ui').dataset.phase === 'results', n);
const drive = (keys, device) => page.evaluate((d) => (window.__e2e.drive = d), { keys, device });
/** Waits for the button to come back up: two taps on neighbouring steps would be one long press. */
const tap = async (button) => {
  await page.evaluate((b) => window.__e2e.taps.push(b), button);
  await rest(0.1);
};
const text = (selector) => page.evaluate((s) => [...document.querySelectorAll(s)].filter((n) => n.offsetParent).map((n) => n.textContent), selector);
/** Waits in game time, which falls behind the wall clock when a frame is slow. */
const rest = async (seconds) => {
  const from = await page.evaluate(() => window.__e2e.polls);
  await until((n) => window.__e2e.polls >= n, from + seconds * 60);
};
const RACE_TIMEOUT = 420;
const transmission = async () => (await text('.rr-option-value'))[0];
const gear = async () => (await text('.rr-gear-value'))[0];
const livery = async () => (await text('.rr-livery-name'))[0];
/** The lettering of the livery notices in view: what the locked one takes, and what the last race earned. */
const lockTerms = async () => page.evaluate(() => document.querySelector('.rr-lock.rr-shown .rr-lock-terms')?.textContent ?? null);
const padlocks = () => page.evaluate(() => document.querySelectorAll('.rr-swatch.rr-locked').length);
const prizes = async () => (await text('.rr-prize-name')).join(', ');
const nameOf = (driver, id) => ROSTER.find((d) => d.name === driver).liveries.find((l) => l.id === id).name.toUpperCase();
/** Goes through the liveries with one press and checks which it lands on, and what that one takes if it is locked. */
async function dress(press, driver, id, terms = null) {
  const before = await livery();
  await press();
  await until((name) => document.querySelector('.rr-livery-name').textContent !== name, before, 10);
  expect('livery', await livery(), nameOf(driver, id));
  expect('what it takes', await lockTerms(), terms);
}
const picked = async () => (await text('.rr-picked .rr-cast-name'))[0];
/** Moves the highlight along the line-up and checks who it lands on. */
async function choose(driver, press) {
  const at = ROSTER.findIndex((d) => d.name.toUpperCase() === driver);
  for (let i = 0; i < ROSTER.length && (await picked()) !== driver; i++) {
    const before = await picked();
    await press();
    await until((name) => document.querySelector('.rr-picked .rr-cast-name').textContent !== name, before, 10);
  }
  expect('picked', await picked(), driver);
  expect('its car', (await text('.rr-stats-car'))[0], ROSTER[at].car.name.toUpperCase());
  expect('lit pips', await page.evaluate(() => document.querySelectorAll('.rr-stats .rr-lit').length), Object.values(ROSTER[at].car.ratings).reduce((a, b) => a + b));
}

/** Goes on from the select screen, and along the tour and down the variants to the one wanted. */
async function travel(to, { confirm, right, down }) {
  await confirm();
  await reach('venue');
  const here = async () => [(await text('.rr-stop.rr-picked .rr-stop-name'))[0], (await text('.rr-variant.rr-picked .rr-variant-name'))[0]];
  const wanted = [venue.name.toUpperCase(), to.toUpperCase()];
  const seek = async (which, press) => {
    for (let i = 0; i < 10 && (await here())[which] !== wanted[which]; i++) {
      const before = (await here()).join();
      await press();
      await until((was) => ['.rr-stop.rr-picked .rr-stop-name', '.rr-variant.rr-picked .rr-variant-name'].map((q) => document.querySelector(q).textContent).join() !== was, before, 10);
    }
  };
  await seek(0, right);
  await seek(1, down);
  expect('venue', (await here()).join(', '), wanted.join(', '));
}
const KEYS = { confirm: () => page.keyboard.press('Enter'), right: () => page.keyboard.press('ArrowRight'), down: () => page.keyboard.press('ArrowDown') };
const PAD = { confirm: () => tap(0), right: () => tap(15), down: () => tap(13) };

async function checkResults(label, run, driver, { laps: distance }, at, where = venue) {
  expect(`${label} headline`, (await text('.rr-headline'))[0], headline({ ...run, total: FIELD_SIZE }, driver));
  expect(`${label} total`, (await text('.rr-results .rr-total'))[0], formatTime(run.total));
  expect(`${label} venue`, (await text('.rr-results-place'))[0], placeName(where, at));
  const field = await text('.rr-results .rr-field-row[data-band]');
  expect(`${label} cars classified`, field.length, FIELD_SIZE);
  expect(`${label} player's row`, (await text('.rr-results .rr-me'))[0], (row) => row === field[run.position - 1] && row.startsWith(`${run.position}${driver.name.toUpperCase()}`));
  if (run.position > 1) expect(`${label} place`, (await text('.rr-results .rr-tagline'))[0], (s) => s.includes(`${ordinal(run.position).toUpperCase()} OF ${FIELD_SIZE}`));
  const laps = await text('.rr-results .rr-lap-row .rr-time');
  expect(`${label} laps`, laps.join(' '), distance === run.laps.length ? run.laps.map(formatTime).join(' ') : (s) => run.laps.every((t) => s.includes(formatTime(t))));
}

/** Three races, as three drivers, and the next visit. */
async function freeRace() {
  console.log('Gamepad only, in a browser that does not count its buttons as permission for sound');
  await drive([], 'pad');
  await tap(0);
  await reach('select');
  await choose('KIT', () => tap(15));
  await choose('CORTINA', () => tap(14));
  await tap(8);
  await reach('title');
  await rest(0.5);
  await tap(0);
  await reach('select');
  expect('pick kept through the title', await picked(), 'CORTINA');
  await tap(0);
  await reach('venue');
  await rest(0.5);
  await tap(8);
  await reach('select');
  await travel(variant, PAD);
  await tap(0);
  await reach('racing');
  expect('sound', await page.evaluate(() => document.getElementById('ui').dataset.sound), 'locked');
  await tap(9);
  await reach('paused');
  await rest(0.5);
  await tap(8);
  await reach('title');
  expect('hint about sound shows', await page.isVisible('.rr-unlock'), true);
  await shot('00-title-pad');
  await page.keyboard.press('ShiftLeft');
  await until(() => document.getElementById('ui').dataset.sound === 'on');
  await page.close();

  page = await openGame();
  await page.waitForTimeout(1500);
  await shot('01-title');
  await page.waitForTimeout(8000);
  await shot('02-title-flight');

  console.log('\nRace 1: clean, keyboard');
  await drive(clean.keys, 'keyboard');
  await page.keyboard.press('Enter');
  await reach('select');
  expect('first pick', await picked(), 'GLIM');
  expect('liveries locked at first', await padlocks(), 3);
  await page.waitForTimeout(1500);
  await shot('02-select');
  await travel(variant, KEYS);
  await page.waitForTimeout(2500);
  expect('the MCs introduce the venue', (await page.evaluate(() => window.__e2e.captions)).some((c) => c.phase === 'venue'), true);
  // The first line of the introduction may be answered, so wait for that too.
  await until(() => [...document.querySelectorAll('.mc-up')].length > 0 && !document.querySelector('.mc-talking'), null, 20);
  await shot('02-venue');
  await page.keyboard.press('Enter');
  await reach('countdown');
  await page.waitForTimeout(1200);
  await shot('03-countdown');
  await reach('racing');
  await page.waitForTimeout(700);
  await shot('04-go');
  const started = await page.evaluate(() => ({ t: performance.now(), frames: window.__e2e.frames }));
  const stepOf = (type, n = 0) => Math.round((clean.events.filter((e) => e.type === type)[n]?.t ?? 0) * 60);
  if (stepOf('driftStart') > 300) {
    await atStep(280);
    expect('somebody new is told how to drift', (await text('.rr-coach.rr-on'))[0], (t) => t?.startsWith('TO DRIFT'));
  }
  await atStep(stepOf('driftStart') + 40);
  await shot('05-drift');
  await atStep(stepOf('checkpoint') + 3);
  await shot('06-gate');
  await atStep(stepOf('showtimeStart') + 8);
  expect('no gear shown in an automatic', await gear(), undefined);
  expect('meter during Showtime', await page.evaluate(() => document.querySelector('.rr-glam').dataset.mode), 'showtime');
  await shot('07-showtime');
  await page.waitForTimeout(1000);
  await shot('08-showtime-later');
  for (const [i, d] of [0.36, 0.45, 0.58, 0.66, 0.74, 0.82].entries()) {
    // Wait for the bot to get that far round lap 2.
    const at = clean.reached[Math.round(d * clean.reached.length)] ?? clean.reached.find((t, k) => k > d * clean.reached.length && t);
    await atStep(Math.round(at * 60));
    await shot(`09-lap2-${i}-${Math.round(d * 100)}`);
  }
  await reach('results', RACE_TIMEOUT);
  const took = await page.evaluate((s) => ({ seconds: (performance.now() - s.t) / 1000, frames: window.__e2e.frames - s.frames }), started);
  console.log(`      ${(took.frames / took.seconds).toFixed(0)} fps, race took ${took.seconds.toFixed(0)}s of real time for ${clean.total.toFixed(0)}s of racing`);
  await page.waitForTimeout(900);
  await shot('10-results');
  await checkResults('race 1', clean, GLIM, track.def, variant);
  const earned = (run) => (run.position === 1 ? ['tour', 'encore'] : ['tour']);
  expect('liveries earned', await prizes(), earned(clean).map((id) => nameOf('Glim', id)).join(', '));
  await page.waitForTimeout(3000);
  await shot('10-results-unlock');
  const best = GLIM.liveries.find((l) => l.id === earned(clean).at(-1)).name;
  await until((name) => window.__e2e.captions.some((c) => c.phase === 'results' && c.text.includes(name)), best, 30);
  expect('the MCs bring up the livery', (await page.evaluate(() => window.__e2e.captions)).at(-1).text, (s) => s.includes(best));
  expect('sound is running', await page.evaluate(() => window.__e2e.audio.state()), 'running');
  expect('loudest sample', await page.evaluate(() => window.__e2e.audio.peak), (v) => v > 0.2 && v < 0.99);
  expect('chorus layer came in', await page.evaluate(() => window.__e2e.audio.chorus), (n) => n > 0);

  console.log('\nA retry from the results with Y, abandoned');
  await drive([], 'pad');
  await tap(3);
  await reach('countdown');
  expect('HUD starts clean', await page.evaluate(() => document.querySelectorAll('.rr-hud .rr-flash').length), 0);
  await page.waitForTimeout(300);
  await shot('11-retry-grid');
  await reach('racing');
  await tap(9);
  await reach('paused');
  await rest(0.5);
  await tap(8);
  await reach('title');
  await rest(0.5);

  console.log('\nRace 2: sloppy, as Rev, in reverse, gamepad');
  await tap(0);
  await reach('select');
  await choose('REV', () => tap(15));
  await drive(sloppy.keys, 'pad');
  await travel('reverse', PAD);
  await page.waitForTimeout(1500);
  await shot('11-venue-reverse');
  await tap(0);
  await reach('racing');
  // The wheel keeps turning towards a held key while paused, so to stay on the recording pause where the keys are settled.
  const settled = sloppy.keys.findIndex((k, i) => i > 600 && sloppy.keys.slice(i - 20, i + 20).every((other) => other === k));
  await page.evaluate((step) => (window.__e2e.tapAt = { step, button: 9 }), settled);
  await reach('paused', 60);
  expect('paused with the keys settled', await page.evaluate(() => window.__e2e.pausedAt), settled);
  await page.waitForTimeout(600);
  await shot('12-paused-pad');
  await tap(9);
  await reach('racing');
  await atStep(Math.round((sloppy.events.find((e) => e.type === 'wallHit')?.t ?? 0) * 60) + 3);
  await shot('13-wall');
  const low = sloppy.events.find((e) => e.type === 'lowTime');
  if (low) {
    await atStep(Math.round(low.t * 60) + 50);
    await shot('14-low-time');
  }
  await reach('results', RACE_TIMEOUT);
  await rest(1.2);
  await shot('15-results-sloppy');
  await checkResults('race 2', sloppy, REV, REVERSE.def, 'reverse');
  expect('liveries earned', await prizes(), earned(sloppy).map((id) => nameOf('Rev', id)).join(', '));
  await tap(2);
  await reach('venue');
  const onward = tracks.venues[(tracks.venues.indexOf(venue) + 1) % tracks.venues.length];
  expect('next venue', (await text('.rr-stop.rr-picked .rr-stop-name'))[0], onward.name.toUpperCase());
  const pips = () => page.evaluate((i) => [...document.querySelectorAll('.rr-stop')[i].querySelectorAll('.rr-mark')].map((n) => n.dataset.mark), tracks.venues.indexOf(venue));
  const markOf = (run) => (run.position === 1 ? 'win' : 'finish');
  expect('tour progress', (await pips())[1], variant === 'reverse' && clean.position === 1 ? 'win' : markOf(sloppy));
  if (variant === 'standard') expect('tour progress from race 1', (await pips())[0], markOf(clean));
  await rest(0.5);
  await shot('15-next-venue');
  await tap(8);
  await reach('select');
  expect('livery until asked', await livery(), nameOf('Rev', 'house'));
  expect('liveries still locked', await padlocks(), 3 - earned(sloppy).length);
  await dress(() => tap(13), 'Rev', 'tour');
  await page.waitForTimeout(1500);
  await shot('15-select-livery');

  console.log('\nRace 3: as Moxie, with nobody at the wheel');
  await drive([], 'keyboard');
  await choose('MOXIE', () => page.keyboard.press('ArrowRight'));
  await dress(() => page.keyboard.press('ArrowUp'), 'Moxie', 'gold', 'WIN A TOUR AS MOXIE');
  await dress(() => page.keyboard.press('ArrowUp'), 'Moxie', 'encore', 'WIN A RACE AS MOXIE');
  await page.waitForTimeout(1500);
  await shot('16-select-locked');
  await dress(() => page.keyboard.press('ArrowUp'), 'Moxie', 'tour', 'FINISH A RACE AS MOXIE');
  expect('transmission until asked', await transmission(), 'AUTOMATIC');
  await page.keyboard.press('KeyT');
  await until(() => document.querySelector('.rr-option-value').textContent === 'MANUAL', null, 10);
  await page.waitForTimeout(1500);
  await shot('16-select-misfire');
  await travel(variant, KEYS);
  await page.keyboard.press('Enter');
  await reach('racing');
  await page.keyboard.press('Escape');
  await reach('paused');
  await rest(0.5);
  await page.keyboard.press('KeyR');
  await reach('countdown');
  await reach('racing');
  expect('gear at GO', await gear(), '1');
  await page.keyboard.press('KeyE');
  await rest(0.2);
  await page.keyboard.press('KeyE');
  await rest(0.2);
  expect('gear after changing up twice', await gear(), '3');
  await page.keyboard.press('KeyQ');
  await rest(0.2);
  expect('gear after changing down', await gear(), '2');
  await shot('16-manual');
  await reach('results', 90);
  await rest(1.2);
  await shot('17-time-up');
  expect('race 3 headline', (await text('.rr-headline'))[0], "THAT'S A WRAP!");
  expect('nothing earned by running out of time', await prizes(), '');
  expect("race 3 player's row", (await text('.rr-results .rr-me'))[0], (row) => row.startsWith(`${FIELD_SIZE}MOXIE`));
  await page.keyboard.press('Backspace');
  await reach('title');
  await page.waitForTimeout(500);
  // Rev's laps in reverse only count there, unless that is where Glim's were too.
  const bestLap = Math.min(...clean.laps, ...(variant === 'reverse' ? sloppy.laps : []));
  expect('venue on the title', (await text('.rr-title-track'))[0], placeName(venue, variant));
  expect('best lap on the title', (await text('.rr-title-best .rr-time'))[0], formatTime(bestLap));
  expect('who set it', (await text('.rr-title-best .rr-record-driver'))[0], clean.laps.includes(bestLap) ? 'GLIM' : 'REV');
  expect('back on the title', await phase(), 'title');

  console.log('\nCaptions');
  for (const c of await page.evaluate(() => window.__e2e.captions)) console.log(`  ${c.phase.padEnd(9)} ${(c.step / 60).toFixed(1).padStart(6)}s  ${c.text}`);

  console.log('\nThe next visit');
  await page.reload();
  await page.waitForSelector('#ui[data-phase=title]', { state: 'attached' });
  await page.keyboard.press('Enter');
  await reach('select');
  expect('pick remembered on the next visit', await picked(), 'MOXIE');
  expect('transmission remembered', await transmission(), 'MANUAL');
  expect('a locked livery is not kept', await livery(), nameOf('Moxie', 'house'));
  await choose('REV', () => page.keyboard.press('ArrowRight'));
  expect('livery remembered', await livery(), nameOf('Rev', 'tour'));
  await choose('GLIM', () => page.keyboard.press('ArrowRight'));
  expect('liveries earned remembered', await padlocks(), 3 - earned(clean).length);
  await page.keyboard.press('Enter');
  await reach('venue');
  expect('venue remembered', (await text('.rr-venue-name'))[0], venue.name.toUpperCase());
  expect('variant remembered', (await text('.rr-variant.rr-picked .rr-variant-name'))[0], variant.toUpperCase());
}

const saved = () => page.evaluate(() => JSON.parse(localStorage['rouge-racer:options'] ?? '{}'));
/** The options that are up, as they read: LABEL VALUE. */
const settings = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.rr-set')].filter((n) => n.getClientRects().length).map((n) => [n.querySelector('.rr-set-label').textContent, n.querySelector('.rr-set-value').textContent])));
const highlighted = () => page.evaluate(() => document.activeElement?.querySelector?.('.rr-set-label')?.textContent ?? document.activeElement?.textContent);

/** The options from the title, by keys and by pad, what they do at once and what is left of them after a reload; then a key and a button moved. */
async function comfort() {
  console.log('\nThe options');
  await page.close();
  page = await openGame();
  await reach('title');
  const root = () => page.evaluate(() => ({ ...document.getElementById('ui').dataset }));
  const press = async (...keys) => {
    for (const key of keys) {
      await page.keyboard.press(key);
      await rest(0.1);
    }
  };
  await until(() => document.querySelector('.rr-settings'), null, 20);
  await press('ArrowLeft', 'Enter');
  expect('the options are up', await page.isVisible('.rr-settings'), true);
  expect('highlighted', await highlighted(), 'MUTE');
  await press('ArrowDown', 'ArrowLeft', 'ArrowLeft', 'ArrowLeft');
  expect('music', (await settings()).MUSIC, '7');
  await press('KeyN');
  expect('second page', Object.keys(await settings()).slice(0, 3).join(), 'REDUCED FLASHING,REDUCED MOTION,CAMERA');
  await press('Enter', 'ArrowDown', 'Enter', 'ArrowDown', 'ArrowRight', 'ArrowRight');
  expect('at once', await root(), (r) => r.flashing === 'reduced' && r.motion === 'reduced');
  expect('camera', (await settings()).CAMERA, 'FAR');
  await shot('60-options-picture');
  await press('ArrowUp', 'ArrowUp', 'ArrowUp', 'ArrowRight');
  expect('along the pages', Object.keys(await settings())[0], 'CAPTIONS');
  await press('ArrowDown', 'ArrowDown', 'ArrowDown', 'Space', 'ArrowDown', 'Space', 'ArrowDown', 'ArrowRight');
  expect('third page', JSON.stringify(await settings()), JSON.stringify({ CAPTIONS: 'NORMAL', 'BEHIND THEM': '9', 'HIGH CONTRAST': 'ON', 'SHAPES FOR COLOURS': 'ON', SPEED: 'MPH' }));
  await shot('60-options-reading');
  await press('KeyN', 'KeyN', 'KeyN');
  expect('last page', Object.keys(await settings()).join(), 'HOW TO PLAY,STORY,RESET RECORDS,CREDITS');
  await press('Enter');
  expect('how to play', [(await text('.rr-settings .rr-headline'))[0], (await text('.rr-how-title')).length].join(), 'HOW TO PLAY,7');
  await shot('60-how-to-play');
  await press('Backspace', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter');
  expect('credits', [(await text('.rr-settings .rr-headline'))[0], (await text('.rr-credit-name'))[0]].join(), 'CREDITS,Glim');
  expect('of whom somebody new has not met everybody', (await text('.rr-credit-title')).includes('ZINGERS'), false);
  await press('Escape');
  expect('back among the options', [(await text('.rr-settings .rr-headline'))[0], await highlighted()].join(), 'OPTIONS,CREDITS');
  await press('Backspace');
  expect('closed', [await page.isVisible('.rr-settings'), await phase()].join(), 'false,title');
  await page.reload();
  await page.waitForSelector('#ui[data-phase=title]', { state: 'attached' });
  expect('remembered', await root(), (r) => r.flashing === 'reduced' && r.motion === 'reduced' && r.contrast === 'high' && r.cues === 'shapes');
  expect('saved', (({ musicVolume, units, camera, version }) => ({ musicVolume, units, camera, version }))(await saved()), (o) => JSON.stringify(o) === '{"musicVolume":0.7,"units":"mph","camera":"far","version":2}');

  if (!BROWSER) {
    const cdp = await page.context().newCDPSession(page);
    const { errors, data } = await cdp.send('Page.getAppManifest');
    expect('web manifest', [errors.length, JSON.parse(data).name].join(), '0,Rouge Racer');
    // Pages opened by Playwright are private windows, which install nothing.
    expect('what keeps it from being installed', (await cdp.send('Page.getInstallabilityErrors')).installabilityErrors.map((e) => e.errorId).join(), 'in-incognito');
    const pictures = await page.evaluate(async (icons) => Promise.all(icons.map(async ({ src, sizes }) => {
      const picture = await createImageBitmap(await (await fetch(src)).blob());
      return `${picture.width}x${picture.height}` === sizes;
    })), JSON.parse(data).icons);
    expect('icons of the size they say', pictures.join(), 'true,true,true');
  }

  console.log('\nTab, and the options by pad');
  await until(() => document.querySelector('.rr-settings'), null, 20);
  await press('Tab', 'Tab', 'Tab', 'Tab');
  expect('Tab goes along the menu', await page.evaluate(() => `${document.activeElement.textContent} ${document.activeElement.classList.contains('rr-picked')}`), 'OPTIONS true');
  await press('Enter');
  expect('Enter opens it once', await page.isVisible('.rr-settings'), true);
  await press('Escape');
  await drive([], 'pad');
  await tap(0);
  await rest(0.2);
  await tap(2);
  await tap(2);
  await tap(2);
  expect('pages by pad', Object.keys(await settings())[0], 'STEERING HELP');
  await tap(13);
  await tap(0);
  expect('auto gas by pad', (await settings())['AUTO GAS'], 'ON');
  await tap(8);
  expect('closed by pad', await page.isVisible('.rr-settings'), false);

  console.log('\nOther keys');
  await drive([], 'keyboard');
  await press('KeyO', 'ArrowUp');
  while ((await highlighted()) !== 'CONTROLS') await press('ArrowRight');
  const slot = (name, i = 0) => page.locator('.rr-remap-row', { has: page.locator(`.rr-remap-name:text-is("${name}")`) }).locator('.rr-remap-slot').nth(i);
  const said = async () => (await text('.rr-settings-help'))[0];
  await slot('GAS').click();
  await page.keyboard.press('KeyI');
  expect('gas', await slot('GAS').textContent(), 'I');
  await slot('SHOWTIME').click();
  await page.keyboard.press('KeyF');
  expect('a key that was taken changes places', [await slot('SHOWTIME').textContent(), await slot('TRICK').textContent()].join(), 'F,SPACE');
  expect('and says so', await said(), 'F was on TRICK, which has moved.');
  await slot('BACK', 1).click();
  await page.keyboard.press('KeyN');
  expect('the last key of anything stays', [await slot('BACK', 1).textContent(), await said()].join(), '+,N is all that NEXT has. Give that another one first.');
  await slot('MUTE').click();
  await page.keyboard.press('Escape');
  expect('left as it was', [await slot('MUTE').textContent(), await page.isVisible('.rr-settings')].join(), 'M,true');
  await shot('61-remap');
  await page.locator('.rr-remap-head button').first().click();
  await drive([], 'pad');
  await slot('PAUSE').click();
  await rest(0.2);
  await tap(4);
  await drive([], 'keyboard');
  expect('a pad button', [await slot('PAUSE').textContent(), await slot('GEAR DOWN').textContent()].join(), 'LB,START');
  await press('Backspace');
  expect('the controls on the title', await page.evaluate(() => [...document.querySelectorAll('.rr-controls .rr-for-keyboard')].map((n) => n.textContent).join(' ')), '← → I ↓ F ESC');

  console.log('\nA race with them');
  await press('ArrowRight', 'Enter');
  await reach('select');
  await press('Enter');
  await reach('venue');
  await rest(0.5);
  await press('Enter');
  await reach('racing');
  const speed = async () => Number((await text('.rr-speed-value'))[0]);
  // The gas looked after itself until here.
  await page.evaluate(() => (window.__e2e.drive.device = 'pad'));
  await rest(1);
  expect('auto gas', await speed(), (v) => v > 5);
  expect('in miles', (await text('.rr-speed .rr-label'))[0], 'MPH');
  await tap(4);
  await reach('paused');
  await page.evaluate(() => (window.__e2e.drive.device = 'keyboard'));
  await rest(0.4);
  await shot('62-paused');
  await press('KeyO');
  expect('the options over a race', [await page.isVisible('.rr-settings'), await phase()].join(), 'true,paused');
  await press('KeyN', 'KeyN', 'KeyN', 'ArrowDown', 'ArrowDown');
  while ((await settings())['AUTO GAS'] === 'ON') await page.locator('.rr-set', { hasText: 'AUTO GAS' }).click();
  await press('Escape');
  await rest(0.2);
  expect('back to the pause screen', [await page.isVisible('.rr-settings'), await phase()].join(), 'false,paused');
  await press('Enter');
  await reach('racing');
  const before = await speed();
  await page.keyboard.down('KeyI');
  await rest(1.2);
  await page.keyboard.up('KeyI');
  expect('gas on its new key', [before, await speed()], ([a, b]) => b > a + 5);
  const view = async () => (await saved()).camera;
  await press('KeyC');
  expect('the next camera', await view(), 'standard');
  await shot('62-race');
  await press('Escape');
  await reach('paused');
  await rest(0.5);
  await press('KeyO', 'KeyN', 'ArrowUp');
  while ((await highlighted()) !== 'CONTROLS') await press('ArrowRight');
  await page.locator('.rr-remap-head button', { hasText: 'RESET ALL' }).click();
  expect('all as it was', [await slot('GAS').textContent(), (await saved()).bindings].join(), 'RT,');
  await press('Backspace', 'Backspace');
  await reach('title');
}

/** On a phone: from the title to the results and back, steering with the pads on the screen, step for step as the bot did with keys. */
/** What the game cannot help, and has to live with. */
async function trouble() {
  console.log('\nTrouble from outside');
  await page.close();
  page = await openGame();
  const notice = async () => (await text('.rr-notice')).filter(Boolean).join();
  expect('nothing to say', await notice(), '');
  const race = async () => {
    await page.keyboard.press('Enter');
    await reach('select');
    await page.keyboard.press('Enter');
    await reach('venue');
    await page.keyboard.press('Enter');
    await reach('racing');
  };
  await race();
  await page.keyboard.down('ArrowUp');
  await rest(2);
  /** Colours in the 3D picture. Read in the frame it is drawn in, as it is gone after that. */
  const colours = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => {
    const small = Object.assign(document.createElement('canvas'), { width: 64, height: 36 });
    const g = small.getContext('2d');
    g.drawImage(document.getElementById('game'), 0, 0, 64, 36);
    done(new Set(new Uint32Array(g.getImageData(0, 0, 64, 36).data.buffer)).size);
  })));
  const before = await colours();
  expect('colours in the picture', before, (n) => n > 30);
  await page.evaluate(() => (window.__e2e.card = document.getElementById('game').getContext('webgl2').getExtension('WEBGL_lose_context')).loseContext());
  await reach('paused');
  expect('without a graphics card the race waits, and says why', await notice(), (n) => /graphics card/.test(n));
  await rest(0.5);
  await page.evaluate(() => window.__e2e.card.restoreContext());
  await until(() => !document.querySelector('.rr-notice').textContent, null, 20);
  await rest(0.5);
  expect('and with it back the picture is too', await colours(), (n) => n > before * 0.5);
  await shot('70-card-back');
  await page.keyboard.press('Escape');
  await reach('racing');
  await rest(1);
  await shot('70-racing-on');

  const show = (hidden) => page.evaluate((hidden) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
  await show(true);
  await reach('paused');
  await until(() => window.__e2e.audio.state() === 'suspended', null, 20);
  await show(false);
  await until(() => window.__e2e.audio.state() === 'running', null, 20);
  expect('back from another tab', [await phase(), await page.evaluate(() => window.__e2e.audio.state())].join(), 'paused,running');
  await page.evaluate(() => window.__e2e.audio.context.suspend());
  await until(() => window.__e2e.audio.state() === 'running', null, 20);
  expect('the sound comes back after a call', await page.evaluate(() => window.__e2e.audio.state()), 'running');

  const size = () => page.evaluate(() => (({ width, height }) => `${width}x${height}`)(document.getElementById('game')));
  const cdp = BROWSER ? null : await page.context().newCDPSession(page);
  const screen = async (width, height, deviceScaleFactor) => {
    if (BROWSER) await page.setViewportSize({ width, height });
    else await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor, mobile: false });
    await rest(0.3);
    return size();
  };
  expect('the picture at 960x540', await size(), '480x270');
  expect('at 700x700', await screen(700, 700, 1), '233x233');
  expect('at 960x540', await screen(960, 540, 1), '480x270');
  if (!BROWSER) expect('the same size on a screen with five pixels for every four', await screen(960, 540, 1.25), '400x225');
  if (!BROWSER) expect('and with twice as many', await screen(960, 540, 2), '480x270');
  await screen(960, 540, 1);
  await page.keyboard.press('Escape');
  await reach('racing');

  await page.close();
  page = await openGame({ blocked: true });
  await page.waitForSelector('#ui[data-phase=title]', { state: 'attached' });
  expect('a browser that saves nothing', await notice(), (n) => /saving/.test(n));
  await shot('71-not-saved');
  await page.keyboard.press('KeyM');
  await race();
  expect('can still be played in', await phase(), 'racing');
  await until(() => !document.querySelector('.rr-notice').textContent, null, 30);
  expect('and does not go on about it', await notice(), '');
}

async function byTouch() {
  console.log('\nBy touch, held sideways');
  await page.close();
  page = await openGame({ phone: { width: 740, height: 360 } });
  await reach('title');
  await until(() => document.querySelector('.rr-touch') && document.querySelector('.rr-settings'), null, 20);
  await drive([], 'touch');
  const root = (name) => page.evaluate((n) => document.getElementById('ui').dataset[n], name);
  const touch = async (selector, hasText) => {
    await page.locator(`${selector}:visible`, hasText ? { hasText } : {}).first().tap();
    await rest(0.15);
  };
  expect('a phone needs no keys on its prompts', [await root('device'), (await text('.rr-key')).length].join(), 'touch,0');
  await shot('70-touch-title');
  await touch('.rr-menu-item', 'OPTIONS');
  await touch('.rr-settings-tab', 'READING');
  await touch('.rr-set', 'SHAPES FOR COLOURS');
  expect('an option by finger', (await settings())['SHAPES FOR COLOURS'], 'ON');
  await touch('.rr-set', 'SHAPES FOR COLOURS');
  await shot('70-touch-options');
  await touch('.rr-settings .rr-prompt', 'DONE');
  await touch('.rr-menu-item', 'FREE RACE');
  await reach('select');
  await touch('.rr-cast-card', 'AZURE');
  expect('a driver by finger', await picked(), 'AZURE');
  await touch('.rr-cast-card', 'GLIM');
  await touch('.rr-option', 'GEARS');
  expect('the gearbox by finger', await transmission(), 'MANUAL');
  await touch('.rr-option', 'GEARS');
  await shot('71-touch-select');
  await touch('.rr-prompt', 'CHOOSE VENUE');
  await reach('venue');
  await touch('.rr-stop', 'LASER PEAK');
  expect('a venue by finger', await stopName(), 'LASER PEAK');
  await touch('.rr-stop', venue.name.toUpperCase());
  await touch('.rr-variant', variant.toUpperCase());
  await rest(1);
  await shot('71-touch-venue');
  await drive(clean.keys, 'touch');
  await touch('.rr-prompt', 'RACE!');
  await reach('countdown');
  await page.waitForTimeout(1500);
  await shot('72-touch-countdown');
  await reach('racing');
  await atStep(Math.round((clean.events.find((e) => e.type === 'driftStart')?.t ?? 0) * 60) + 40);
  await shot('73-touch-drift');
  await atStep(Math.round((clean.events.find((e) => e.type === 'showtimeStart')?.t ?? 0) * 60) + 40);
  await shot('73-touch-showtime');
  await reach('results', RACE_TIMEOUT);
  expect('the controls go with the race', await page.isVisible('.rr-touch'), false);
  await rest(1.5);
  await shot('74-touch-results');
  await checkResults('race by touch', clean, GLIM, track.def, variant);
  await touch('.rr-results .rr-prompt', 'TITLE');
  await reach('title');

  console.log('\nWith two real fingers, held upright');
  await page.close();
  page = await openGame({ phone: { width: 360, height: 740 } });
  await reach('title');
  await until(() => document.querySelector('.rr-touch') && document.querySelector('.rr-settings'), null, 20);
  await drive([], 'touch');
  await shot('75-upright-title');
  await touch('.rr-menu-item', 'FREE RACE');
  await reach('select');
  await touch('.rr-option', 'GEARS');
  await rest(1);
  await shot('75-upright-select');
  await touch('.rr-prompt', 'CHOOSE VENUE');
  await reach('venue');
  await rest(1);
  await shot('75-upright-venue');
  await touch('.rr-prompt', 'RACE!');
  await reach('countdown');
  await page.waitForTimeout(1500);
  await shot('76-upright-countdown');
  await reach('racing');
  const cdp = await page.context().newCDPSession(page);
  const middle = (zone) => page.evaluate((z) => {
    const { x, y, width, height } = document.querySelector(z).getBoundingClientRect();
    return { x: x + width / 2, y: y + height / 2 };
  }, zone.startsWith('.') ? zone : `[data-zone=${zone}]`);
  /** Those that come down, move or are lifted. */
  const fingers = async (type, ...points) => {
    await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
    await rest(0.1);
  };
  const lit = () => page.evaluate(() => [...document.querySelectorAll('.rr-touch .rr-on')].map((n) => n.dataset.zone).sort().join());
  const speed = async () => Number((await text('.rr-speed-value'))[0]);
  const [gas, left, right, up, stop] = await Promise.all(['throttle', 'left', 'right', 'shiftUp', '.rr-touch-pause'].map(middle));
  await fingers('touchStart', { ...gas, id: 1 });
  await fingers('touchStart', { ...gas, id: 1 }, { ...right, id: 2 });
  expect('two fingers down', await lit(), 'right,throttle');
  await fingers('touchMove', { ...gas, id: 1 }, { ...left, id: 2 });
  expect('the one that steers has slid across', await lit(), 'left,throttle');
  await fingers('touchMove', { ...gas, id: 1 }, { x: gas.x - 6, y: gas.y - 4, id: 2 });
  expect('and on to the gas, which is not for it', await lit(), 'throttle');
  await fingers('touchMove', { ...gas, id: 1 }, { ...right, id: 2 });
  await rest(0.5);
  await shot('77-upright-driving');
  await fingers('touchEnd', { ...right, id: 2 });
  expect('one lifted', await lit(), 'throttle');
  await rest(1);
  expect('and off it goes', await speed(), (v) => v > 20);
  const geared = await gear();
  await fingers('touchStart', { ...gas, id: 1 }, { ...up, id: 3 });
  await fingers('touchEnd', { ...up, id: 3 });
  expect('a gear up with the gas down', [geared, await gear()].join(), '1,2');
  await fingers('touchStart', { ...gas, id: 1 }, { ...stop, id: 4 });
  await reach('paused');
  await fingers('touchEnd', { ...gas, id: 1 }, { ...stop, id: 4 });
  await rest(0.4);
  await shot('78-upright-paused');
  expect('nothing has moved, been picked or grown', await page.evaluate(() => [scrollX, scrollY, getSelection().toString(), visualViewport.scale].join()), '0,0,,1');
  await touch('.rr-pause .rr-prompt', 'OPTIONS');
  await touch('.rr-settings-tab', 'DRIVING');
  await page.locator('.rr-set', { hasText: 'TOUCH' }).locator('.rr-set-arrow').last().tap();
  await rest(0.2);
  expect('the other layout', (await settings()).TOUCH, 'DRAG');
  await touch('.rr-settings .rr-prompt', 'DONE');
  await touch('.rr-pause .rr-prompt', 'RESUME');
  await reach('racing');
  await rest(1.5);
  expect('the gas looks after itself', await speed(), (v) => v > 25);
  await fingers('touchStart', { x: 90, y: 500, id: 1 });
  await fingers('touchMove', { x: 150, y: 480, id: 1 });
  await shot('79-upright-drag');
  await page.keyboard.press('ShiftLeft');
  await rest(0.2);
  expect('gone at the touch of a key', [await root('device'), await page.isVisible('.rr-touch')].join(), 'keyboard,false');
  await page.keyboard.press('Escape');
  await reach('paused');
  await rest(0.5);
  await page.keyboard.press('Backspace');
  await reach('title');
}

/** A race against the staff's ghost, faster than real time: the splits, what comes of it, the replay, and the code of it taken in by another browser. */
async function timeAttack() {
  console.log('\nTime Attack');
  await page.close();
  page = await openGame();
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  const recorder = await browser.newPage();
  await recorder.goto(vite.resolvedUrls.local[0]);
  const run = await recorder.evaluate(async ({ venue, variant }) => {
    const [{ tapedGame }, { STAFF }, { PROFILES }] = await Promise.all(['taped', 'staff-run', 'bot'].map((f) => import(`/src/dev/${f}.ts`)));
    const taped = tapedGame({ venue, variant, mode: 'timeAttack', staff: STAFF });
    const splits = taped.heard('split');
    const { totalTime, lapTimes } = taped.race(PROFILES.clean);
    return { keys: [...taped.keys], total: totalTime, laps: lapTimes, splits: splits.map((s) => s.seconds), ghost: taped.game.lastGhost };
  }, { venue: venue.id, variant });
  await recorder.close();
  const { formatSplit } = await vite.ssrLoadModule('/src/ui/format.ts');
  const { ghostVerdict } = await vite.ssrLoadModule('/src/ui/ghost-text.ts');

  await page.keyboard.press('ArrowRight');
  await KEYS.confirm();
  await reach('select');
  expect('what for', (await text('.rr-select .rr-live + *, .rr-select .rr-venue')).join(' '), (s) => s.includes('TIME ATTACK'));
  await travel(variant, KEYS);
  await until(() => document.querySelector('.rr-venue-foot .rr-prompts .rr-prompt-label')?.textContent !== 'GHOST: NONE', null, 20);
  expect('who to beat', (await text('.rr-venue-foot .rr-prompts .rr-prompt-label'))[0], 'GHOST: ROOKIE');
  await page.keyboard.press('KeyT');
  await rest(0.3);
  await shot('80-ghosts');
  expect('the ghosts there are', (await text('.rr-ghosts-name')).join(', '), 'STAFF ROOKIE, STAFF, NOBODY AT ALL');
  await page.keyboard.press('Escape');
  await rest(0.3);
  expect('closed', [await page.isVisible('.rr-ghosts'), await phase()].join(), 'false,venue');
  await drive(run.keys, 'keyboard');
  await KEYS.confirm();
  await reach('racing');
  await page.evaluate(() => (window.__e2e.speed = 4));
  expect('nobody else there', [await page.isVisible('.rr-place'), await page.isVisible('.rr-tower'), await page.isVisible('.rr-ghost')].join(), 'false,false,true');
  await atStep(240);
  await shot('81-ghost');
  await until(() => document.querySelector('.rr-ghost > .rr-split').textContent !== '', null);
  await shot('81-ghost-split');
  expect('the first split', (await text('.rr-ghost > .rr-split'))[0], (s) => run.splits.map(formatSplit).includes(s));
  await reach('results', RACE_TIMEOUT);
  await page.evaluate(() => (window.__e2e.speed = 1));
  await rest(1.2);
  await shot('82-time-attack-results');
  expect('total', (await text('.rr-results .rr-total'))[0], formatTime(run.total));
  expect('laps', (await text('.rr-results .rr-lap-row .rr-time')).join(' '), run.laps.map(formatTime).join(' '));
  expect('against the ghost', (await text('.rr-results .rr-tagline'))[0], ghostVerdict(run.ghost, ROSTER));
  expect('the last split', await page.evaluate(() => document.querySelector('.rr-ghost > .rr-split').textContent), formatSplit(run.splits.at(-1)));

  console.log('\nThe race again');
  await page.keyboard.press('KeyC');
  await reach('replay');
  await rest(6);
  await shot('83-replay');
  await page.keyboard.press('KeyC');
  await rest(1);
  await shot('83-replay-behind');
  await page.keyboard.press('KeyC');
  await page.evaluate(() => (window.__e2e.speed = 6));
  // It runs on for a moment with the clock stopped.
  await until((total) => document.querySelector('.rr-replay-time .rr-time').textContent === total || document.getElementById('ui').dataset.phase !== 'replay', formatTime(run.total));
  expect('its clock at the end', await page.evaluate(() => document.querySelector('.rr-replay-time .rr-time').textContent), formatTime(run.total));
  await reach('results', RACE_TIMEOUT);
  await page.evaluate(() => (window.__e2e.speed = 1));
  expect('the results as they were', (await text('.rr-results .rr-total'))[0], formatTime(run.total));

  console.log('\nA ghost for somebody else');
  await rest(1.2);
  await page.keyboard.press('KeyN');
  await reach('venue');
  await page.keyboard.press('ArrowLeft');
  await rest(0.3);
  await page.keyboard.press('KeyT');
  await rest(0.3);
  await page.locator('.rr-ghosts-row', { hasText: 'MY BEST' }).first().click();
  await page.locator('.rr-ghosts-button', { hasText: 'COPY CODE' }).click();
  await until(() => document.querySelector('.rr-ghosts-said').textContent.includes('copied'), null, 10);
  await shot('84-ghosts-copied');
  const code = await page.evaluate(() => navigator.clipboard.readText());
  expect('letters in a code', code.length, (n) => code.startsWith('RR1-') && n < 7000);
  // Free Race has none of it.
  expect('records apart', await page.evaluate((id) => ['time-attack', 'records'].map((kind) => JSON.parse(localStorage.getItem(`rouge-racer:${kind}:${id}`))?.bestTotal ?? null).join(), variant === 'standard' ? venue.id : `${venue.id}:${variant}`), (v) => Math.abs(parseFloat(v) - run.total) < 0.01 && v.endsWith(','));
  expect('kept in the store', await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('rouge-racer:ghost:')).length), (n) => n > 0);
  await page.close();
  page = await openGame();
  await page.evaluate((at) => localStorage.clear() ?? (localStorage['rouge-racer:venue'] = at), variant === 'standard' ? venue.id : `${venue.id}:${variant}`);
  await page.reload();
  await reach('title');
  await page.keyboard.press('ArrowRight');
  await KEYS.confirm();
  await reach('select');
  await choose('REV', KEYS.right);
  await KEYS.confirm();
  await reach('venue');
  await until(() => document.querySelector('.rr-ghosts'), null, 20);
  await page.keyboard.press('KeyT');
  await page.locator('.rr-ghosts-code').click();
  const take = async (letters) => {
    const before = (await text('.rr-ghosts-said'))[0];
    await page.locator('.rr-ghosts-code').fill(letters);
    await page.locator('.rr-ghosts-button', { hasText: 'TAKE IN' }).click();
    await until((was) => ![was, 'Driving it round to see...'].includes(document.querySelector('.rr-ghosts-said').textContent), before ?? '', 30);
    return (await text('.rr-ghosts-said'))[0];
  };
  expect('half a code', await take(code.slice(0, 900)), (s) => s.startsWith('That is not a whole ghost'));
  await page.locator('.rr-ghosts-code').click();
  await page.keyboard.type('mnt');
  expect('typing goes in the box and nowhere else', [await page.isVisible('.rr-ghosts'), (await page.inputValue('.rr-ghosts-code')).includes('mnt')].join(), 'true,true');
  expect('all of it', await take(code), `Glim's ghost, ${placeName(venue, variant)}, ${formatTime(run.total)}. Checked, and out to be beaten.`);
  await shot('85-ghost-taken-in');
  await page.keyboard.press('Escape');
  await rest(0.3);
  await KEYS.confirm();
  await reach('racing');
  await rest(3);
  await shot('86-ghost-sent');
  expect('who is ahead', (await text('.rr-ghost > *'))[0], 'FROM GLIM');
  await page.keyboard.press('Escape');
  await reach('paused');
  await rest(0.5);
  await page.keyboard.press('Backspace');
  await reach('title');
}

/** One stop driven to the flag, one out of time, an encore, and giving up, with the page closed in between. */
async function goOnTour() {
  console.log('\nThe first stop of a tour');
  await page.close();
  page = await openGame();
  await reach('title');
  const menu = async () => (await text('.rr-menu-item')).join(', ');
  const mine = async (table) => (await text(`${table} .rr-me > :not(.rr-tour-move)`)).filter(Boolean).join(' ');
  const me = () => mine('.rr-hub');
  const telling = () => page.isVisible('.rr-story');
  /** Hears out what is said before a stop. */
  const hearOut = async () => {
    for (let i = 0; i < 5 && (await telling()); i++) {
      await rest(0.2);
      console.log(`      ${(await page.evaluate(() => document.querySelector('.rr-story .rr-live-text').textContent))}`);
      await KEYS.confirm();
      await rest(0.2);
    }
    expect('the hub once it is told', [await telling(), await page.isVisible('.rr-hub')].join(), 'false,true');
  };
  expect('title menu', await menu(), 'FREE RACE, TIME ATTACK, GO ON TOUR, OPTIONS');
  await page.keyboard.press('ArrowRight');
  await rest(0.1);
  await page.keyboard.press('ArrowRight');
  await KEYS.confirm();
  await reach('select');
  expect('difficulty', (await text('.rr-select-foot .rr-prompts .rr-prompt-label'))[0], 'HEADLINER');
  await rest(1);
  await shot('30-tour-select');
  await KEYS.confirm();
  await reach('tour');
  const { GLAMOUR_PRIX } = tour;
  await until(() => document.querySelector('.rr-story:not([hidden])'), null, 10);
  expect('the MCs wait for the story', await page.evaluate(() => document.querySelectorAll('.mc-up').length), 0);
  await rest(3);
  await shot('30-story');
  await hearOut();
  const nameAt = (i) => {
    const { venue: id, variant: v } = tour.stopsOf(GLAMOUR_PRIX)[i];
    return placeName(tracks.venues.find((s) => s.id === id), v);
  };
  expect('first stop', (await text('.rr-hub-venue'))[0], nameAt(0));
  expect('drivers in the standings', (await text('.rr-hub .rr-tour-drivers .rr-tour-row')).length, FIELD_SIZE);
  expect('nobody to beat yet', await page.isVisible('.rr-hub-rival'), false);
  await rest(3);
  await shot('30-hub');
  await drive(firstStop.keys, 'keyboard');
  await KEYS.confirm();
  await reach('racing');
  // Each of them during the warning and on the road, wherever the player is by then.
  const tricks = firstStop.events.filter((e) => e.type === 'trick' && e.payload.phase !== 'end').map(({ t, payload: { id, phase } }, i) => [`${i + 1}-${id}-${phase}`, Math.round((t + (phase === 'warn' ? 0.7 : 1.2)) * 60)]);
  expect('tricks in the race', tricks.length, (n) => n > 0);
  for (const [name, step] of tricks) {
    await atStep(step);
    await shot(`31-trick-${name}`);
  }
  await reach('results', RACE_TIMEOUT);
  await rest(1.2);
  await shot('32-tour-results');
  const at = tour.stopsOf(GLAMOUR_PRIX)[0];
  await checkResults('first stop', firstStop, GLIM, tracks.venueTrack(at.venue, at.variant).def, at.variant, tracks.venues.find((v) => v.id === at.venue));
  expect('points gained', (await text('.rr-gain-points'))[0], `+${firstStop.points} POINTS`);
  expect('no going back', (await text('.rr-results .rr-prompt-label')).join(', '), 'STANDINGS, REPLAY, TITLE');
  await KEYS.confirm();
  await until(() => document.querySelector('.rr-tally.rr-done:not([hidden])'), null, 20);
  await shot('32-tour-standings');
  expect('phase behind the standings', await phase(), 'results');
  const standing = `${firstStop.standing} GLIM ${firstStop.points}`;
  expect('standings after the count', await mine('.rr-tally'), `${firstStop.standing} GLIM +${firstStop.points} ${firstStop.points}`);
  expect('on from there', (await text('.rr-results .rr-prompt-label')).join(', '), 'CONTINUE, REPLAY, TITLE');
  await KEYS.confirm();
  await reach('tour');
  await until(() => document.querySelector('.rr-story:not([hidden])'), null, 10);
  await page.keyboard.press('KeyN');
  await rest(0.2);
  expect('the hub once it is skipped', [await telling(), await page.isVisible('.rr-hub')].join(), 'false,true');
  expect('standings', await me(), standing);
  expect('second stop', (await text('.rr-hub-venue'))[0], nameAt(1));
  expect('somebody to beat', await page.isVisible('.rr-hub-rival'), true);
  await rest(3);
  await shot('33-hub');
  await page.keyboard.press('Backspace');
  await reach('title');

  console.log('\nThe tour on the next visit');
  await page.reload();
  await page.waitForSelector('#ui[data-phase=title]', { state: 'attached' });
  expect('title menu', await menu(), 'CONTINUE TOUR, FREE RACE, TIME ATTACK, NEW TOUR, OPTIONS');
  await shot('34-title-tour');
  await KEYS.confirm();
  await reach('tour');
  await rest(0.5);
  expect('it is not told twice', await telling(), false);
  expect('standings remembered', await me(), standing);
  await drive([], 'keyboard');
  await KEYS.confirm();
  await reach('results', RACE_TIMEOUT);
  await rest(1.2);
  await shot('35-tour-time-up');
  expect('what to do about it', (await text('.rr-results .rr-prompt-label')).join(', '), 'ENCORE! 3 LEFT, STANDINGS, REPLAY, TITLE');
  await KEYS.confirm();
  await rest(0.5);
  expect('or from the standings', (await text('.rr-results .rr-prompt-label')).join(', '), 'ENCORE! 3 LEFT, TAKE THE ZERO, REPLAY, TITLE');
  await page.keyboard.press('KeyR');
  await reach('countdown');
  await page.keyboard.press('Escape');
  await reach('paused');
  await rest(0.5);
  expect('restarting is free as long as nothing has come of it', (await text('.rr-pause .rr-prompt-label')).slice(1, 3).join(', '), 'RESTART, QUIT');
  await page.keyboard.press('Backspace');
  await reach('title');
  await KEYS.confirm();
  await reach('tour');
  expect('encores left', (await text('.rr-hub-encores'))[0], 'ENCORES LEFT: 2');
  expect('same stop', (await text('.rr-hub-venue'))[0], nameAt(1));
  await page.keyboard.press('KeyR');
  await rest(0.3);
  expect('giving up asks first', await phase(), 'tour');
  await page.keyboard.press('KeyR');
  await reach('title');
  await rest(0.3);
  expect('title menu', await menu(), 'FREE RACE, TIME ATTACK, GO ON TOUR, OPTIONS');

  console.log('\nThe end of a tour');
  await page.evaluate((save) => localStorage.setItem('rouge-racer:career', save), JSON.stringify(savedTour(12)));
  await page.reload();
  await page.waitForSelector('#ui[data-phase=title]', { state: 'attached' });
  await KEYS.confirm();
  await reach('tour');
  await until(() => document.querySelector('.rr-tour-end .rr-headline').textContent, null, 10);
  await rest(4.5);
  await shot('36-ending');
  expect('ending', (await text('.rr-tour-end .rr-headline'))[0], 'TOUR CHAMPION!');
  expect('gold record, and a band', await prizes(), `${nameOf('Glim', 'gold')}, RUCKUS, VELOUR, FUGUE`);
  await KEYS.confirm();
  await rest(0.3);
  await shot('37-final-tables');
  expect('final table', (await mine('.rr-tour-end')).split(' ')[0], '1');
  const chorus = await page.evaluate(() => window.__e2e.audio.chorus);
  await KEYS.confirm();
  await rest(8);
  await shot('38-credits');
  expect('credits', (await text('.rr-credit-title'))[0], 'STARRING');
  expect('with the chorus of the song', (await page.evaluate(() => window.__e2e.audio.chorus)) - chorus, (n) => n > 0);
  await KEYS.confirm();
  await reach('title');
  await rest(0.3);
  expect('title menu', await menu(), 'FREE RACE, TIME ATTACK, GO ON TOUR, TOUR HISTORY, OPTIONS');
  await page.keyboard.press('ArrowLeft');
  await rest(0.2);
  await page.keyboard.press('ArrowLeft');
  await KEYS.confirm();
  await rest(0.3);
  await shot('39-tour-history');
  expect('best places', (await text('.rr-history-row:not(.rr-blank) .rr-history-place')).join(', '), '–, 1ST, –');
  await page.keyboard.press('Backspace');
  await rest(0.3);
  expect('history closed', [await page.isVisible('.rr-history'), await phase()].join(), 'false,title');
  console.log('\nCaptions');
  for (const c of await page.evaluate(() => window.__e2e.captions)) console.log(`  ${c.phase.padEnd(9)} ${(c.step / 60).toFixed(1).padStart(6)}s  ${c.text}`);
}

/** The bonus stage after the first leg, on a tour that has got that far: played, paused, rewarded, and then again from the title. */
async function musicVideo() {
  console.log('\nThe Music Video after the first leg');
  await page.close();
  page = await openGame();
  await page.evaluate((save) => localStorage.setItem('rouge-racer:career', save), JSON.stringify(savedTour(4, 'glim', { bonusDue: true })));
  await page.reload();
  await page.waitForSelector('#ui[data-phase=title]', { state: 'attached' });
  const menu = async () => (await text('.rr-menu-item')).join(', ');
  const beat = () => page.evaluate(() => Number(document.querySelector('.rr-video').dataset.beat));
  const atBeat = (n) => until((n) => Number(document.querySelector('.rr-video').dataset.beat) >= n || document.querySelector('.rr-video').dataset.state === 'over', n, 120);
  const graded = () => until(() => document.querySelector('.rr-video').dataset.state === 'over', null, 240);
  const saved = () => page.evaluate(() => JSON.parse(localStorage['rouge-racer:career']).current);
  expect('title menu before it has been seen', await menu(), 'CONTINUE TOUR, FREE RACE, TIME ATTACK, NEW TOUR, OPTIONS');
  await page.evaluate((chart) => (window.__e2e.chart = chart), videoChart);
  const { encores } = await saved();
  await KEYS.confirm();
  await reach('bonus');
  expect('its title', (await text('.rr-video-title'))[0], videoTitle);
  await atBeat(-1);
  await shot('40-video-card');
  await atBeat(24);
  await shot('41-video');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Backspace');
  await rest(0.3);
  expect('it cannot be left by accident', await phase(), 'bonus');
  await page.keyboard.press('Escape');
  await reach('paused');
  const at = await beat();
  await page.waitForTimeout(1500);
  expect('the beat while it is paused', await beat(), at);
  expect('what can be done about it', (await text('.rr-pause .rr-prompt-label')).join(', '), (s) => /^RESUME, RESTART · NO ENCORE, QUIT, SOUND: ON, SKIP, OPTIONS, TIMING: 0 MS$/.test(s));
  await shot('42-video-paused');
  await page.keyboard.press('Escape');
  await reach('bonus');
  await atBeat(at + 2);
  await atBeat((videoChart.holds[0].from + videoChart.holds[0].to) / 2);
  await shot('43-video-bend');
  await atBeat(videoChart.drop + 6);
  await shot('44-video-drop');
  await graded();
  await rest(1.5);
  await shot('45-video-grade');
  const grade = (await text('.rr-video-letter'))[0];
  // Slow frames cost it some: the beat on screen is only as fresh as the last of them.
  expect('grade', grade, (g) => ['S', 'A', 'B'].includes(g));
  const { points, encores: back } = rewardFor(VIDEO.id, grade);
  expect('reward', (await text('.rr-video-reward'))[0], (s) => s.startsWith(`+${points} TOUR POINT`) && s.includes('ENCORE') === back > 0);
  expect('saved behind the grade', (await saved()).bonuses, (b) => b.length === 1 && b[0].grade === grade && b[0].points === points);
  expect('encores with it', (await saved()).encores, encores + back);
  await KEYS.confirm();
  await reach('tour');
  await until(() => document.querySelector('.rr-story:not([hidden])'), null, 10);
  await page.keyboard.press('KeyN');
  await rest(1);
  await shot('46-hub-after-video');
  expect('the leg after it', (await text('.rr-hub-next .rr-label'))[0], (s) => s.endsWith('LEG 2'));
  expect('its grade on the map', (await text('.rr-leg-star'))[0], grade);
  await page.keyboard.press('Backspace');
  await reach('title');
  expect('title menu', await menu(), 'CONTINUE TOUR, FREE RACE, TIME ATTACK, NEW TOUR, VIDEOS, OPTIONS');
  await page.keyboard.press('ArrowLeft');
  await rest(0.2);
  await page.keyboard.press('ArrowLeft');
  await rest(0.2);
  await KEYS.confirm();
  await rest(0.3);
  expect('videos seen', await menu(), `${videoTitle} · ${grade}, BACK`);
  await shot('47-title-videos');
  await page.evaluate(() => (window.__e2e.chart = null));
  await KEYS.confirm();
  await reach('bonus');
  await atBeat(4);
  await page.keyboard.press('Escape');
  await reach('paused');
  await rest(0.5);
  expect('nothing to skip to from the title', (await text('.rr-pause .rr-prompt-label')).includes('SKIP'), false);
  await page.keyboard.press('Backspace');
  await reach('title');
  await rest(1);
  await shot('48-title-after-video');
  console.log('\nCaptions');
  for (const c of await page.evaluate(() => window.__e2e.captions)) console.log(`  ${c.phase.padEnd(9)}  ${c.text}`);
}

/** From the first stop to the credits as Squall, against a recording made leg by leg: what a Music Video gives back changes what comes after it. */
async function wholeTour() {
  console.log('\nA whole tour, as Squall');
  await page.close();
  page = await openGame();
  const recorder = await browser.newPage();
  await recorder.goto(vite.resolvedUrls.local[0]);
  const saved = () => page.evaluate(() => JSON.parse(localStorage['rouge-racer:career']).current);
  const recordFrom = async (races) =>
    recorder.evaluate(async ({ from, races }) => {
      const { playTour } = await import('/src/dev/tour-run.ts');
      return playTour({ profile: 'clean', driver: 'squall', difficulty: 'headliner', seed: 0, races, from }).races;
    }, { from: await saved(), races });
  const speed = (times) => page.evaluate((n) => (window.__e2e.speed = n), times);
  const HASTE = 6;
  const { GLAMOUR_PRIX } = tour;
  const stops = tour.stopsOf(GLAMOUR_PRIX);
  const squall = ROSTER.find((d) => d.id === 'squall');
  await page.keyboard.press('ArrowRight');
  await rest(0.1);
  await page.keyboard.press('ArrowRight');
  await KEYS.confirm();
  await reach('select');
  await choose('SQUALL', KEYS.right);
  await KEYS.confirm();
  await reach('tour');

  let ahead = [];
  for (const [i, stop] of stops.entries()) {
    const at = tracks.venues.find((v) => v.id === stop.venue);
    await until(() => document.querySelector('.rr-story:not([hidden])'), null, 10);
    if (i === 0) await shot('50-tour-story');
    await page.keyboard.press('KeyN');
    await rest(0.3);
    expect(`stop ${i + 1}`, (await text('.rr-hub-venue'))[0], placeName(at, stop.variant));
    if (i === 1) {
      // Past the first checkpoint, and out by way of the title.
      const [run] = ahead;
      ahead = [];
      await drive(run.keys, 'keyboard');
      await KEYS.confirm();
      await reach('racing');
      await atStep(Math.round((run.events.find((e) => e.type === 'checkpoint').t + 1) * 60));
      await page.keyboard.press('Escape');
      await reach('paused');
      await rest(0.5);
      expect('what leaving costs', (await text('.rr-pause .rr-prompt-label')).slice(1, 3).join(', '), 'ENCORE! 3 LEFT, QUIT · −1 ENCORE');
      await shot('51-tour-paused');
      await page.keyboard.press('Backspace');
      await reach('title');
      await drive([], 'keyboard');
      await rest(0.5);
      await KEYS.confirm();
      await reach('tour');
      expect('and it has', (await text('.rr-hub-encores'))[0], 'ENCORES LEFT: 2 · LEAVING TOOK ONE');
      await shot('52-tour-back');
    }
    if (ahead.length === 0) ahead = await recordFrom(4 - (i % 4));
    const run = ahead.shift();
    await rest(0.5);
    await drive(run.keys, 'keyboard');
    await speed(HASTE);
    await KEYS.confirm();
    await reach('racing');
    await reach('results', RACE_TIMEOUT);
    await rest(1.5);
    await speed(1);
    await checkResults(`stop ${i + 1}`, run, squall, tracks.venueTrack(at.id, stop.variant).def, stop.variant, at);
    await KEYS.confirm();
    await until(() => document.querySelector('.rr-tally.rr-done:not([hidden])'), null, 20);
    expect(`stop ${i + 1} standings`, (await text('.rr-tally .rr-me > :not(.rr-tour-move)')).filter(Boolean).slice(0, 2).join(' '), `${run.standing} SQUALL`);
    await shot(`53-tour-stop-${String(i + 1).padStart(2, '0')}`);
    await rest(0.3);
    await KEYS.confirm();
    if (!stop.bonus) continue;
    await reach('bonus');
    const def = STAGES[stop.bonus];
    await page.evaluate((chart) => (window.__e2e.chart = chart), makeChart(def, VIDEO_SONGS[def.song]));
    await until(() => document.querySelector('.rr-video').dataset.state === 'over', null, 240);
    await rest(1.5);
    await shot(`54-tour-${stop.bonus}`);
    expect(`grade of ${def.title}`, (await text('.rr-video-letter'))[0], (g) => ['S', 'A', 'B'].includes(g));
    await page.evaluate(() => (window.__e2e.chart = null));
    await KEYS.confirm();
    await reach('tour');
  }
  await recorder.close();
  await until(() => document.querySelector('.rr-tour-end .rr-headline').textContent, null, 10);
  const { results } = await saved().then((s) => s ?? { results: [] });
  expect('nothing left under way', results.length, 0);
  await rest(4);
  await shot('55-tour-ending');
  const place = await page.evaluate(() => JSON.parse(localStorage['rouge-racer:career']).history[0].place);
  expect('place in the history', place, (p) => p >= 1 && p <= 3);
  expect('its ending', (await text('.rr-tour-end .rr-headline'))[0], place === 1 ? 'TOUR STOLEN!' : 'ALMOST STOLEN!');
  await KEYS.confirm();
  await rest(0.3);
  await shot('56-tour-tables');
  await KEYS.confirm();
  await rest(0.3);
  await KEYS.confirm();
  await reach('title');
  console.log('\nCaptions of the tour');
  for (const c of await page.evaluate(() => window.__e2e.captions)) console.log(`  ${c.phase.padEnd(9)}  ${c.text}`);
}

/** Three more to pick from, once a tour has been finished. */
async function meetTheZingers() {
  console.log('\nThe Zingers');
  const locked = () => page.evaluate(() => document.querySelectorAll('.rr-cast-card.rr-locked').length);
  const visit = async () => {
    await page.reload();
    await page.waitForSelector('#ui[data-phase=title]', { state: 'attached' });
    await KEYS.confirm();
    await reach('select');
    await rest(0.3);
  };
  await page.evaluate(() => localStorage.removeItem('rouge-racer:career'));
  await visit();
  expect('locked to begin with', await locked(), 3);
  await choose('GLIM', KEYS.right);
  await page.keyboard.press('ArrowLeft');
  await rest(0.3);
  expect('last of those who are not', await picked(), 'CORTINA');
  await page.evaluate(() => localStorage.setItem('rouge-racer:career', JSON.stringify({ current: null, history: [{ driver: 'glim', difficulty: 'openingAct', place: 5 }], begun: 1 })));
  await visit();
  expect('locked after a tour', await locked(), 0);
  for (const name of ['RUCKUS', 'VELOUR', 'FUGUE']) await choose(name, KEYS.right);
  await shot('36-zingers');
  await page.keyboard.press('Backspace');
  await reach('title');
}

const stopName = async () => (await text('.rr-stop.rr-picked .rr-stop-name'))[0];
const onStop = (name) => until((n) => document.querySelector('.rr-stop.rr-picked .rr-stop-name').textContent === n, name.toUpperCase(), 10);

/** Once each way along the tour and through every variant is a round; what the page holds on to must not grow with them. */
async function leaks() {
  console.log('\nTen times round the tour');
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Performance.enable');
  const measure = async () => {
    await cdp.send('HeapProfiler.collectGarbage');
    const { metrics } = await cdp.send('Performance.getMetrics');
    const of = (name) => metrics.find((m) => m.name === name).value;
    return { nodes: of('Nodes'), listeners: of('JSEventListeners'), audio: of('AudioHandlers'), megabytes: of('JSHeapUsedSize') / 1e6 };
  };
  /** The music comes and goes, a hundred nodes or two at a time; what stays is what is there when there is least. */
  const holding = async () => {
    const audio = [];
    for (let i = 0; i < 8; i++) {
      audio.push((await measure()).audio);
      await rest(0.4);
    }
    return { ...(await measure()), audio: Math.min(...audio) };
  };
  const round = async () => {
    for (const { name } of [...tracks.venues.slice(tracks.venues.indexOf(venue) + 1), ...tracks.venues.slice(0, tracks.venues.indexOf(venue) + 1)]) {
      await KEYS.right();
      await onStop(name);
      await KEYS.down();
      // Long enough for it to be put up.
      await rest(0.5);
    }
  };
  await round();
  await round();
  const before = await holding();
  const audio = [before.audio];
  for (let i = 0; i < 10; i++) {
    await round();
    audio.push((await holding()).audio);
  }
  const after = await holding();
  expect('page nodes and listeners held', after.nodes - before.nodes + after.listeners - before.listeners, (n) => n <= 5);
  // The music comes and goes: anything from 75 to 340, whatever has been before. What a leak would raise is the least of a few.
  const least = (counts) => Math.min(...counts);
  expect('audio nodes held', audio, (all) => least(all.slice(-4)) < least(all.slice(0, 4)) + 150);
  expect('megabytes held', [before.megabytes, after.megabytes].map((n) => Number(n.toFixed(1))), ([a, b]) => b < a + 6);
}

/** The file with the next venue's scenery fails once and then takes its time. */
async function slowVenue() {
  console.log('\nA venue that is slow to arrive');
  await page.close();
  page = await openGame();
  let [asked, release] = [0, () => {}];
  const held = new Promise((go) => (release = go));
  await page.route('**/assets/galleria-*.js', async (route) => {
    if (asked++ === 0) return route.abort();
    await held;
    await route.continue();
  });
  await page.reload();
  await page.waitForSelector('#ui[data-phase=title]', { state: 'attached' });
  await KEYS.confirm();
  await reach('select');
  await KEYS.confirm();
  await reach('venue');
  await KEYS.right();
  await onStop('Galleria Loop');
  const go = async () => (await text('.rr-venue-foot .rr-prompt-main .rr-prompt-label'))[0];
  expect('the race prompt while it is on its way', await go(), 'LOADING...');
  await KEYS.confirm();
  const from = await page.evaluate(() => window.__e2e.polls);
  await page.waitForTimeout(3000);
  expect('steps of the game in the 3 s after pressing it', (await page.evaluate(() => window.__e2e.polls)) - from, (n) => n > 90);
  expect('still on the venue screen', await phase(), 'venue');
  await shot('18-setting-up');
  release();
  await until(() => document.querySelector('.rr-venue-foot .rr-prompt-main .rr-prompt-label').textContent === 'RACE!', null, 20);
  await KEYS.confirm();
  await reach('racing');
  await page.close();
  // The first failure is reported by the browser and by the game, and was asked for.
  const expected = /ERR_FAILED|theme did not load/;
  problems.splice(0, problems.length, ...problems.filter((p) => !expected.test(p)));
}

async function restOfTour() {
  page = await openGame();
  await KEYS.confirm();
  await reach('select');
  await KEYS.confirm();
  await reach('venue');
  await KEYS.right();
  for (const [i, { id, variant: v }] of TOUR.entries()) {
    const at = tracks.venues.find((s) => s.id === id);
    const { def } = tracks.venueTrack(id, v);
    console.log(`\nOn tour: ${at.name}, ${v}`);
    await onStop(at.name);
    for (let k = 0; k < 4 && (await text('.rr-variant.rr-picked .rr-variant-name'))[0] !== v.toUpperCase(); k++) {
      await KEYS.down();
      await rest(0.2);
    }
    await drive(onTour[i].keys, 'keyboard');
    await rest(3);
    await shot(`20-${id}-venue`);
    await KEYS.confirm();
    await reach('racing');
    const moments = { gate: ['checkpoint', -12], showtime: ['showtimeStart', 8], later: ['showtimeStart', 60], wall: ['wallHit', 3] };
    const shots = Object.entries(moments).map(([name, [type, off]]) => ({ name, step: Math.round((onTour[i].events.find((e) => e.type === type)?.t ?? 0) * 60) + off }));
    for (const { name, step } of shots.sort((a, b) => a.step - b.step)) {
      await atStep(step);
      await shot(`20-${id}-${name}`);
    }
    await reach('results', RACE_TIMEOUT);
    await rest(1.2);
    await shot(`20-${id}-results`);
    await checkResults(id, onTour[i], GLIM, def, v, at);
    await page.keyboard.press('KeyN');
    await reach('venue');
  }
  expect('and round to the start', await stopName(), tracks.venues[0].name.toUpperCase());
  expect('venues with a race on the poster', await page.evaluate(() => [...document.querySelectorAll('.rr-stop')].filter((s) => s.querySelector('.rr-mark[data-mark]:not([data-mark=""])')).length), TOUR.length);
  console.log('\nCaptions');
  for (const c of await page.evaluate(() => window.__e2e.captions)) console.log(`  ${c.phase.padEnd(9)} ${(c.step / 60).toFixed(1).padStart(6)}s  ${c.text}`);
}
if (tourOnly) await wholeTour();
else if (ghostsOnly) await timeAttack();
else if (comfortOnly) {
  await comfort();
  if (!BROWSER) await byTouch();
} else if (troubleOnly) await trouble();
else {
  await freeRace();
  if (!only && !BROWSER) await leaks();
  await comfort();
  if (!BROWSER) await byTouch();
  if (!BROWSER) await timeAttack();
  await trouble();
  await goOnTour();
  await musicVideo();
  await meetTheZingers();
  if (!only) {
    await wholeTour();
    await slowVenue();
    await restOfTour();
  }
}

await browser.close();
await server.close();
await vite.close();
if (problems.length) {
  console.error(`\n${problems.join('\n')}`);
  process.exit(1);
}
console.log(`\nAll good. Screenshots in ${shotDir}`);
