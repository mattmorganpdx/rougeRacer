// Renders the audio graph offline in headless Chrome and measures it: `node scripts/audio-check.mjs [wavDir]`
// Fails if anything is silent, clips, or leans on the soft clipper. With `wavDir`, also writes each scenario as a
// WAV to listen to.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const wavDir = process.argv[2];
const server = await createServer({ server: { port: 0, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.route('**/favicon.ico', (r) => r.fulfill({ status: 204 }));
await page.goto(`${server.resolvedUrls.local[0]}src/audio/rig.ts`);

const stingers = await page.evaluate(async () => Object.keys((await import('/src/audio/stingers.ts')).STINGERS));

// The scenario runs in the page; `name` picks what is audible.
const render = (name) =>
  page.evaluate(async (name) => {
    const { AudioRig } = await import('/src/audio/rig.ts');
    const { mixFor } = await import('/src/audio/mix.ts');
    const solo = { music: 0, cutoff: 18000, car: 0, chorus: 0 };
    const racing = mixFor('racing', false, false);
    const showtime = mixFor('racing', false, true);
    const base = { speed: 0, driftAngle: 0, drifting: false, showtime: 0 };
    const launch = (t) => ({ ...base, speed: 62 * (1 - Math.exp(-t / 4)) });
    const drift = (t) => ({ ...base, speed: 45, driftAngle: 0.3 + 0.3 * Math.sin(t), drifting: true });

    const scenarios = {
      music: { seconds: 63, music: true, mix: { ...racing, car: 0 } },
      'music-chorus': { seconds: 63, music: true, mix: { ...showtime, car: 0 } },
      tunnel: { seconds: 12, music: true, mix: { ...mixFor('racing', true, false), car: 0 } },
      title: { seconds: 12, music: true, mix: mixFor('title', false, false) },
      engine: { seconds: 14, mix: { ...solo, car: 1 }, car: launch, throttle: (t) => (t < 11 ? 1 : 0) },
      drift: { seconds: 6, mix: { ...solo, car: 1 }, car: drift, throttle: () => 1 },
      wall: { seconds: 1, mix: solo, at0: (rig) => rig.wallHit(0.05, 15) },
      everything: {
        seconds: 20,
        music: true,
        mix: showtime,
        car: (t) => ({ ...drift(t), speed: 74, showtime: 1 }),
        throttle: () => 1,
        at0: (rig) => {
          rig.sting(0.5, 'showtime');
          for (const t of [2, 2.4, 6, 11]) rig.wallHit(t, 25);
          rig.sting(6, 'checkpoint');
          rig.sting(6, 'bestLap');
          rig.sting(11, 'glamFull');
          rig.sting(15, 'record');
        },
      },
    };
    const sc = scenarios[name] ?? { seconds: 4, mix: solo, at0: (rig) => rig.sting(0.05, name) };

    const ctx = new OfflineAudioContext(2, sc.seconds * 44100, 44100);
    const rig = new AudioRig(ctx);
    rig.setMaster(0, 1);
    rig.setMix(0, sc.mix);
    if (sc.music) rig.startMusic(0.05);
    const tick = (t) => {
      rig.pump(t);
      if (sc.car) rig.updateCar(t, sc.car(t), sc.throttle(t));
    };
    tick(0);
    sc.at0?.(rig);
    // Pause the render to pump, as the game does; queueing a whole song up front is far slower than real time.
    for (let t = 0.05; t < sc.seconds; t += 0.05) {
      void ctx.suspend(t).then(() => {
        tick(ctx.currentTime);
        void ctx.resume();
      });
    }
    const buffer = await ctx.startRendering();
    const [l, r] = [buffer.getChannelData(0), buffer.getChannelData(1)];

    let peak = 0;
    let sum = 0;
    let bent = 0;
    let quietRun = 0;
    let longestQuiet = 0;
    const pcm = new Int16Array(l.length * 2);
    for (let i = 0; i < l.length; i++) {
      const a = Math.max(Math.abs(l[i]), Math.abs(r[i]));
      if (!(a <= peak)) peak = a;
      if (a > 0.8) bent++;
      quietRun = a < 0.002 ? quietRun + 1 : 0;
      longestQuiet = Math.max(longestQuiet, quietRun);
      sum += (l[i] ** 2 + r[i] ** 2) / 2;
      pcm[i * 2] = l[i] * 32767;
      pcm[i * 2 + 1] = r[i] * 32767;
    }
    let bin = '';
    const bytes = new Uint8Array(pcm.buffer);
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return {
      peak,
      rmsDb: 10 * Math.log10(sum / l.length),
      bentPct: (100 * bent) / l.length,
      gap: longestQuiet / 44100,
      pcm: btoa(bin),
    };
  }, name);

function wav(pcm) {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0);
  h.writeUInt32LE(36 + pcm.length, 4);
  h.write('WAVEfmt ', 8);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(2, 22);
  h.writeUInt32LE(44100, 24);
  h.writeUInt32LE(44100 * 4, 28);
  h.writeUInt16LE(4, 32);
  h.writeUInt16LE(16, 34);
  h.write('data', 36);
  h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

if (wavDir) mkdirSync(wavDir, { recursive: true });
const continuous = ['music', 'music-chorus', 'tunnel', 'title', 'engine', 'drift', 'everything'];
const problems = [];
for (const name of [...continuous, 'wall', ...stingers]) {
  const { peak, rmsDb, bentPct, gap, pcm } = await render(name);
  console.log(
    `${name.padEnd(14)} peak ${peak.toFixed(3)}  rms ${rmsDb.toFixed(1)} dB  over knee ${bentPct.toFixed(2)}%  longest gap ${gap.toFixed(2)}s`,
  );
  if (!(peak > 0.02)) problems.push(`${name} is silent`);
  if (!(peak < 1)) problems.push(`${name} clips`);
  if (bentPct > 1) problems.push(`${name} leans on the soft clipper`);
  if (continuous.includes(name) && gap > 0.3) problems.push(`${name} drops out for ${gap.toFixed(2)}s`);
  if (wavDir) writeFileSync(join(wavDir, `${name}.wav`), wav(Buffer.from(pcm, 'base64')));
}
await browser.close();
await server.close();
problems.push(...errors);
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
