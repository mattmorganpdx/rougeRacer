// Renders the audio graph offline in headless Chrome and measures it: `node scripts/audio-check.mjs [wavDir] [--song id] [--only voice]`
// Everything is played over one song, by default the first, and then every song is checked by itself, by day and at night.
// Fails if anything is silent, clips, or leans on the soft clipper, or if the rest of the field crowds the player's car
// or the music; or if a volume lets anything but its own through; or if an MC cannot be heard over the race, or talks past the end of their caption. With `wavDir`, also writes each scenario as a WAV to listen to.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const args = process.argv.slice(2);
const songAt = args.indexOf('--song');
const song = songAt < 0 ? 'boardwalk' : args.splice(songAt, 2)[1];
const onlyAt = args.indexOf('--only');
/** Only those that begin like this, and none of the comparisons. */
const only = onlyAt < 0 ? null : args.splice(onlyAt, 2)[1];
const wavDir = args[0];
/** How far any song may be from the first in loudness, dB. */
const SONG_SPREAD = 2;
const server = await createServer({ server: { port: 0, watch: null }, logLevel: 'error' });
await server.listen();
// There is nothing to be seen.
const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-gpu'] });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.route('**/favicon.ico', (r) => r.fulfill({ status: 204 }));
await page.goto(`${server.resolvedUrls.local[0]}src/audio/rig.ts`);

const engines = await page.evaluate(async () => (await import('/src/race/roster.ts')).ROSTER.map((d) => `engine ${d.id}`));
const stingers = await page.evaluate(async () => (await import('/src/audio/stingers.ts')).STINGER_NAMES);
// Those of the Music Videos come with the stages.
const songs = await page.evaluate(async () => {
  await (await import('/src/bonus/index.ts')).loadStages();
  return Object.keys((await import('/src/audio/songs/index.ts')).SONGS);
});
if (!songs.includes(song)) throw new Error(`--song takes one of ${songs.join(', ')}`);
/** `song <id> [night] [chorus]` */
const ALONE = songs.flatMap((id) => ['', ' night'].flatMap((hour) => ['', ' chorus'].map((layer) => `song ${id}${hour}${layer}`)));

/** The MCs: each of them alone, and both over a race, cutting in on each other; `talk` has the music alone, with and without them. */
const TALKS = ['voice rex', 'voice synthia', 'talk race', 'talk music', 'talk quiet'];

/** A race with a rival going by, one source at a time and then together: `pass:<source>`. */
const PASS_SOURCES = ['music', 'player', 'rivals', 'shimmer', 'contact', 'cues'];
/** A bit of everything with only one of the volumes up, and with none. */
const VOLUMES = ['music', 'effects', 'voice'];
const PASS = [...PASS_SOURCES, 'no-field', 'all'].map((s) => `pass:${s}`);

// The scenario runs in the page; `name` picks what is audible. `raw` leaves the soft clipper out, to see how close to it
// the mix comes.
const render = (name, raw = false) =>
  page.evaluate(async ({ name, raw, song }) => {
    const { AudioRig } = await import('/src/audio/rig.ts');
    const { mixFor } = await import('/src/audio/mix.ts');
    const { contactHit } = await import('/src/audio/contact-hit.ts');
    const { ROSTER, rivalsOf } = await import('/src/race/roster.ts');
    const { engineStyle } = await import('/src/audio/car-tone.ts');
    const { songFor } = await import('/src/audio/songs/index.ts');
    const { bandFor } = await import('/src/audio/stage-cues.ts');
    const { Voices } = await import('/src/audio/voices/index.ts');
    const { speakingTime } = await import('/src/audio/voices/plan.ts');
    const { lineDuration } = await import('/src/mc/commentary.ts');
    const [, only, ...how] = name.startsWith('song ') ? name.split(' ') : [];
    const playing = songFor({ song: only ?? song, night: how.includes('night') });
    /** Once through. */
    const whole = Math.ceil(playing.steps * playing.stepSeconds) + 1;
    const RIVALS = rivalsOf('glim');
    const solo = { music: 0, cutoff: 18000, car: 0, chorus: 0, rivals: 0, shimmer: 0, contact: 0 };
    const racing = mixFor('racing', false, false);
    const showtime = mixFor('racing', false, true);
    const base = { speed: 0, driftAngle: 0, drifting: false, showtime: 0 };
    const launch = (t) => ({ ...base, speed: 62 * (1 - Math.exp(-t / 4)) });
    const drift = (t) => ({ ...base, speed: 45, driftAngle: 0.3 + 0.3 * Math.sin(t), drifting: true });

    // Metres ahead of the player and to the right, by seconds into a 16 s loop that starts over for the whole song. Rev
    // comes up from behind, bumps the player going by on the right, and is caught again; Kit boosts up ahead.
    const LOOP = 16;
    const PACE = 52;
    const lines = {
      rev: (u) => [u < 8 ? -45 + 8 * u : 19 - 4.5 * (u - 8), 2],
      kit: (u) => [18 + (u > 7 ? 9 * Math.min(3, u - 7) : 0), -4],
      squall: () => [14, 3],
      shay: () => [24, -3],
      cortina: (u) => [34 - u, 3],
      moxie: (u) => [-12 - u, -3],
      azure: (u) => [-30 + u, 4],
      razz: () => [50, 0],
    };
    const at = (t, ahead, right, closing = 0) => ({
      ...base,
      x: -right,
      z: PACE * t + ahead,
      vx: 0,
      vz: PACE + closing,
      heading: 0,
      speed: PACE + closing,
    });
    const pack = (t) => {
      const u = t % LOOP;
      return RIVALS.map(({ id, spec }) => {
        const [ahead, right] = lines[id](u);
        const car = at(t, ahead, right, (lines[id](u + 0.01)[0] - ahead) / 0.01);
        if (id === 'kit' && u > 7 && u < 10) car.showtime = 1;
        return { id, spec, car, input: { throttle: 1 } };
      });
    };
    const meet = (t, a, b) => contactHit({ a, b, speed: 9 }, [{ id: 'glim', car: at(t, 0, 0) }, ...pack(t)]);
    const loopEvents = [
      { u: 5.5, kind: 'contact', play: (rig, t) => rig.contact(t, meet(t, 'glim', 'rev')) },
      { u: 6, kind: 'cues', play: (rig, t) => rig.placeCue(t, 'loss') },
      { u: 9, kind: 'contact', play: (rig, t) => rig.contact(t, meet(t, 'shay', 'squall')) },
      { u: 12.6, kind: 'cues', play: (rig, t) => rig.placeCue(t, 'gain') },
      { u: 14, kind: 'cues', play: (rig, t) => rig.placeCue(t, 'lead') },
    ];
    const pass = (source) => {
      const field = source !== 'no-field';
      const level = { music: 'music', player: 'car', rivals: 'rivals', shimmer: 'shimmer', contact: 'contact' }[source];
      const alone = source === 'cues' ? solo : level && { ...solo, [level]: racing[level] };
      const events = loopEvents.filter((e) => source === 'all' || source === e.kind);
      return {
        // The whole song for the full mix, since its loudest bars come once; one loop is enough for a source by itself.
        seconds: alone ? LOOP : whole,
        music: true,
        mix: alone ?? racing,
        car: (t) => at(t, 0, 0),
        throttle: () => 1,
        pack: field ? pack : undefined,
        events: [0, 1, 2, 3].flatMap((i) => events.map((e) => ({ ...e, time: i * LOOP + e.u }))),
      };
    };

    const LINES = {
      rex: ["Go go go! Sorry. Professional voice. GO!", "That's a LOT of glam for one car!", 'Did everybody see the GATE?', 'I can see the MUSIC! It is mostly TRIANGLES!'],
      synthia: ['Clean launch. The clock is now your rival.', 'Through. I have stamped your programme.', 'One hundred and nine decibels. Mostly you.', 'Is time supposed to go up? Only here.'],
    };
    /** One line after the other, as long as each caption lasts; with `both`, by turns, every third one cut off half way. */
    const talk = (who, both = false) => {
      let voices;
      let time = 0.05;
      const said = [];
      for (let i = 0; i < 8; i++) {
        const speaker = both ? ['rex', 'synthia'][i % 2] : who;
        const line = { who: speaker, text: LINES[speaker][both ? i >> 1 : i % 4] };
        const duration = Math.max(lineDuration(line, true), speakingTime(line));
        said.push({ time, play: (rig, t) => (voices ??= new Voices(rig.ctx, rig)).say(t, { ...line, duration }) });
        time += both && i % 3 === 2 ? duration / 2 : duration;
      }
      return { seconds: Math.ceil(time + 0.5), events: said };
    };

    const cue = (kind) => ({ seconds: 3, music: true, mix: solo, at0: (rig) => rig.placeCue(0.05, kind) });
    const scenarios = {
      'place gain': cue('gain'),
      'place loss': cue('loss'),
      'place lead': cue('lead'),
      music: { seconds: whole, music: true, mix: { ...racing, car: 0 } },
      'music-chorus': { seconds: whole, music: true, mix: { ...showtime, car: 0 } },
      tunnel: { seconds: 12, music: true, mix: { ...mixFor('racing', true, false), car: 0 } },
      title: { seconds: 12, music: true, mix: mixFor('title', false, false) },
      // The same launch in each of the cars.
      ...Object.fromEntries(ROSTER.map(({ id, spec }) => [`engine ${id}`, { seconds: 14, mix: { ...solo, car: 1 }, car: launch, throttle: (t) => (t < 11 ? 1 : 0), spec }])),
      // Changing up on the light, then forgetting to, then two gears too low.
      manual: { seconds: 14, mix: { ...solo, car: 1 }, car: (t) => ({ ...launch(t), gear: t < 1 ? 1 : t < 2.5 ? 2 : t < 9 ? 3 : t < 11 ? 5 : 2 }), throttle: () => 1 },
      drift: { seconds: 6, mix: { ...solo, car: 1 }, car: drift, throttle: () => 1 },
      wall: { seconds: 1, mix: solo, at0: (rig) => rig.wallHit(0.05, 15) },
      // A bonus stage: another layer every four beats with a gate on each, a drift held for eight, and Showtime.
      stage: {
        seconds: 24,
        music: true,
        mix: mixFor('bonus', false, false),
        at0: (rig) => rig.setBand(bandFor(0)),
        events: Array.from({ length: 40 }, (_, i) => ({
          time: 0.05 + i * playing.stepSeconds * 4,
          play: (rig, t) => {
            const layers = Math.min(5, Math.floor(i / 4));
            rig.setBand(bandFor(layers));
            rig.setMix(t, mixFor('bonus', false, i >= 32, layers === 5));
            if (i === 32) rig.sting(t, 'showtime');
            rig.hold(t, i >= 24 && i < 32);
            if (i < 24 || i >= 32) rig.gate(t, (i % 5) - 2, i % 3 ? 'perfect' : 'good');
          },
        })),
      },
      'voice rex': { mix: solo, ...talk('rex') },
      'voice synthia': { mix: solo, ...talk('synthia') },
      'talk race': { ...pass('all'), ...talk('', true) },
      // As long as that, so that the one can be held against the other.
      'talk music': { ...pass('music'), ...talk('', true), voiceless: true },
      'talk quiet': { ...pass('music'), seconds: talk('', true).seconds },
      everything: {
        seconds: 20,
        music: true,
        mix: showtime,
        car: (t) => ({ ...at(t, 0, 0), ...drift(t), speed: 74, showtime: 1 }),
        throttle: () => 1,
        pack,
        events: [2, 6, 11].map((time) => ({ time, play: (rig, t) => rig.contact(t, { strength: 1, pan: 0.5 }) })),
        at0: (rig) => {
          rig.sting(0.5, 'showtime');
          for (const t of [2, 2.4, 6, 11]) rig.wallHit(t, 25);
          rig.sting(6, 'checkpoint');
          rig.sting(6, 'bestLap');
          rig.sting(11, 'glamFull');
          rig.sting(15, 'record');
          rig.sting(17.4, 'unlock');
        },
      },
    };
    const sc = name.startsWith('song ')
      ? { seconds: whole, music: true, mix: { ...(how.includes('chorus') ? showtime : racing), car: 0 } }
      : name.startsWith('only ') ? { ...scenarios.everything, seconds: 9, events: [4, 7].map((time) => ({ time, play: (rig, t) => rig.sting(t, 'bulletin') })) }
      : name.startsWith('pass:') ? pass(name.slice(5)) : scenarios[name] ?? { seconds: 4, mix: solo, at0: (rig) => rig.sting(0.05, name) };

    const ctx = new OfflineAudioContext(2, sc.seconds * 44100, 44100);
    if (raw) ctx.createWaveShaper = () => new GainNode(ctx, { gain: 4 });
    const rig = new AudioRig(ctx, playing);
    rig.setMaster(0, 1);
    rig.setMix(0, sc.mix);
    if (name.startsWith('only ')) rig.setVolumes(0, Object.fromEntries(['music', 'effects', 'voice'].map((v) => [v, name === `only ${v}` ? 1 : 0])));
    // What is left of the music under them.
    if (sc.voiceless) rig.setVolumes(0, { music: 1, effects: 1, voice: 0 });
    if (sc.music) rig.startMusic(0.05);
    const tick = (t) => {
      rig.pump(t);
      if (sc.car) rig.updateCar(t, sc.car(t), sc.throttle(t), engineStyle(sc.spec ?? ROSTER[0].spec));
      if (sc.pack) rig.updateRivals(t, sc.car(t), sc.pack(t));
      while (sc.events?.[0]?.time <= t) sc.events.shift().play(rig, t);
    };
    tick(0);
    sc.at0?.(rig);
    // Pause the render to pump, as the game does; queueing a whole song up front is far slower than real time.
    for (let t = 0.05; t < sc.seconds; t += 0.05) {
      void ctx.suspend(t).then(() => {
        // A render left suspended by an error would never end.
        try {
          tick(ctx.currentTime);
        } finally {
          void ctx.resume();
        }
      });
    }
    const began = performance.now();
    const buffer = await ctx.startRendering();
    const cost = (performance.now() - began) / 1000 / sc.seconds;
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
      cost,
      seconds: sc.seconds,
      pcm: btoa(bin),
    };
  }, { name, raw, song });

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
const continuous = [...ALONE, 'music', 'music-chorus', 'tunnel', 'title', ...engines, 'manual', 'drift', 'stage', 'everything'];
const problems = [];
const measured = {};
for (const name of [...continuous, 'wall', ...stingers, 'place gain', 'place loss', 'place lead', ...TALKS, ...PASS, ...VOLUMES.map((v) => `only ${v}`)].filter((n) => !only || n.startsWith(only))) {
  const m = (measured[name] = await render(name));
  if (name === 'pass:no-field' || name === 'pass:all') m.raw = await render(name, true);
  console.log(
    `${name.padEnd(28)} peak ${m.peak.toFixed(3)}  rms ${m.rmsDb.toFixed(1)} dB  over knee ${m.bentPct.toFixed(3)}%  longest gap ${m.gap.toFixed(2)}s` +
      (m.raw ? `  before clipper ${m.raw.peak.toFixed(3)}  render ${(100 * m.cost).toFixed(1)}% of real time` : ''),
  );
  if (!(m.peak > 0.02)) problems.push(`${name} is silent`);
  if (!(m.peak < 1)) problems.push(`${name} clips`);
  if (m.bentPct > 1) problems.push(`${name} leans on the soft clipper`);
  if (continuous.includes(name) && m.gap > 0.3) problems.push(`${name} drops out for ${m.gap.toFixed(2)}s`);
  if (wavDir) writeFileSync(join(wavDir, `${name.replace(/\W/g, '-')}.wav`), wav(Buffer.from(m.pcm, 'base64')));
}

if (only) {
  await browser.close();
  await server.close();
  if (problems.length + errors.length) console.error([...problems, ...errors].join('\n'));
  process.exit(problems.length + errors.length ? 1 : 0);
}

for (const layer of ['', ' chorus']) {
  const level = measured[`song ${songs[0]}${layer}`].rmsDb;
  for (const name of ALONE.filter((n) => n.endsWith(' chorus') === (layer !== ''))) {
    const off = measured[name].rmsDb - level;
    if (Math.abs(off) > SONG_SPREAD) problems.push(`${name} is ${Math.abs(off).toFixed(1)} dB ${off > 0 ? 'louder' : 'quieter'} than ${songs[0]}`);
  }
}

const levelOf = (name) => measured[name].rmsDb;
const apart = levelOf('voice rex') - levelOf('voice synthia');
console.log(`Rex is ${apart.toFixed(1)} dB louder than SYNTHIA; the music steps back by ${(levelOf('talk quiet') - levelOf('talk music')).toFixed(1)} dB for them, over ${measured['talk quiet'].seconds} s of talk`);
if (Math.abs(apart) > 4) problems.push('one of the MCs is a lot louder than the other');
if (levelOf('talk quiet') - levelOf('talk music') < 3) problems.push('the music does not make way for the MCs');
for (const who of ['rex', 'synthia']) {
  const over = levelOf(`voice ${who}`) - levelOf('talk music');
  console.log(`${who} is ${over.toFixed(1)} dB over the music under them`);
  if (over < -1) problems.push(`${who} is lost under the music`);
}

const nothing = await render('only silence');
console.log(`with every volume at nothing${' '.repeat(3)} rms ${nothing.rmsDb.toFixed(1)} dB`);
if (nothing.rmsDb > -50) problems.push('something is heard with every volume at nothing');
for (const v of ['effects', 'voice']) if (measured[`only ${v}`].rmsDb < nothing.rmsDb + 15) problems.push(`there is nothing in the ${v} volume`);

const passing = (source) => measured[`pass:${source}`];
for (const source of ['rivals', 'shimmer', 'contact', 'cues']) {
  for (const star of ['player', 'music']) {
    const under = passing(star).rmsDb - passing(source).rmsDb;
    if (under < 6) problems.push(`${source} is only ${under.toFixed(1)} dB under the ${star}`);
  }
}
// The music alone brushes the clipper on its loudest hits; the field may not make a habit of it.
const added = passing('all').bentPct - passing('no-field').bentPct;
console.log(`the field adds ${added.toFixed(3)}% over the knee`);
if (added > 0.005) problems.push('the field pushes the mix into the soft clipper');

await browser.close();
await server.close();
problems.push(...errors);
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
