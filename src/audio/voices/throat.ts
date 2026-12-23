import type { McSpeaker } from '../../mc/types';
import { noiseBuffer } from '../instruments';
import { CUT, type Spoken } from './plan';

/** Each of the three resonances: how loud, and how narrow. */
const FORMANTS = [
  { level: 1, q: 6 },
  { level: 0.62, q: 10 },
  { level: 0.3, q: 13 },
];
interface Build {
  /** Semitones from the note, how loud, how far off in cents, and the shape of the wave. */
  strings: readonly { up: number; level: number; cents: number; type: OscillatorType }[];
  level: number;
  /** Seconds a mouth takes to get from one sound to the next. */
  glide: number;
  /** How hard it is driven: a tube in the mouth. 0 for none. */
  drive: number;
  /** Trembles by this many cents, this many times a second. */
  vibrato: { cents: number; hz: number };
}
const BUILDS: Readonly<Record<McSpeaker, Build>> = {
  // A choir of one: the note, a fifth, an octave, and a bell on top.
  synthia: {
    strings: [
      { up: 0, level: 0.5, cents: -5, type: 'sawtooth' },
      { up: 0, level: 0.4, cents: 6, type: 'sawtooth' },
      { up: 7, level: 0.24, cents: 0, type: 'sawtooth' },
      { up: 12, level: 0.26, cents: 3, type: 'square' },
    ],
    level: 1.15,
    glide: 0.022,
    drive: 0,
    vibrato: { cents: 7, hz: 5.2 },
  },
  rex: { strings: [{ up: 0, level: 0.75, cents: 0, type: 'sawtooth' }, { up: 0, level: 0.35, cents: 12, type: 'square' }], level: 0.62, glide: 0.045, drive: 2.6, vibrato: { cents: 18, hz: 6.5 } },
};

/** One of the two, built once: strings for a voice, noise for breath, and a mouth to shape them. */
export class Throat {
  private strings: OscillatorNode[];
  private voiced: GainNode;
  private breath: GainNode;
  private hiss: BiquadFilterNode;
  private mouth: BiquadFilterNode[];
  private level: GainNode;
  private build: Build;

  constructor(ctx: BaseAudioContext, who: McSpeaker, out: AudioNode) {
    const build = (this.build = BUILDS[who]);
    const gain = (value: number, to: AudioNode) => {
      const g = ctx.createGain();
      g.gain.value = value;
      g.connect(to);
      return g;
    };
    this.level = gain(0, out);
    let into: AudioNode = this.level;
    if (build.drive > 0) {
      const shaper = ctx.createWaveShaper();
      shaper.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * build.drive));
      shaper.connect(this.level);
      into = shaper;
    }
    this.voiced = ctx.createGain();
    this.voiced.gain.value = 0;
    this.mouth = FORMANTS.map(({ level, q }, i) => {
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.Q.value = q;
      band.frequency.value = [500, 1500, 2500][i];
      this.voiced.connect(band).connect(gain(level, into));
      return band;
    });
    // Some of the chest comes through whatever the mouth does.
    const chest = ctx.createBiquadFilter();
    chest.type = 'lowpass';
    chest.frequency.value = 320;
    this.voiced.connect(chest).connect(gain(0.16, into));

    const wobble = ctx.createOscillator();
    wobble.frequency.value = build.vibrato.hz;
    const depth = ctx.createGain();
    depth.gain.value = build.vibrato.cents;
    wobble.connect(depth);
    wobble.start();
    this.strings = build.strings.map(({ level, cents, type }) => {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.detune.value = cents;
      depth.connect(osc.detune);
      osc.connect(gain(level, this.voiced));
      osc.start();
      return osc;
    });

    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer(ctx, 1);
    noise.loop = true;
    this.hiss = ctx.createBiquadFilter();
    this.hiss.type = 'bandpass';
    this.hiss.Q.value = 1.1;
    this.breath = gain(0, this.level);
    noise.connect(this.hiss).connect(this.breath);
    noise.start();
  }

  private get params(): AudioParam[] {
    return [...this.strings.map((s) => s.frequency), ...this.mouth.map((m) => m.frequency), this.voiced.gain, this.breath.gain, this.hiss.frequency];
  }

  /** Falls silent, whatever there was still to come. */
  hush(at: number): void {
    const { gain } = this.level;
    gain.cancelScheduledValues(at);
    gain.setTargetAtTime(0, at, CUT / 4);
  }

  /** Says a line. The one before it has to have been hushed, or be over. */
  speak(at: number, line: readonly Spoken[]): void {
    const { glide, level, strings } = this.build;
    const last = line.at(-1);
    if (!last) return;
    for (const p of this.params) p.cancelScheduledValues(at);
    this.level.gain.cancelScheduledValues(at);
    this.level.gain.setTargetAtTime(level, at, 0.004);
    this.level.gain.setTargetAtTime(0, at + last.at + last.seconds, 0.025);
    for (const { at: from, seconds, phoneme, from: low, to: high, loud } of line) {
      const t = at + from;
      const move = Math.min(glide, seconds * 0.45);
      this.mouth.forEach((band, i) => band.frequency.setTargetAtTime(phoneme.f[i], t, move / 2.2));
      this.hiss.frequency.setTargetAtTime(phoneme.hiss, t, 0.004);
      this.strings.forEach((osc, i) => {
        const note = (hz: number) => hz * 2 ** (strings[i].up / 12);
        osc.frequency.setTargetAtTime(note(low), t, 0.008);
        if (high !== low) osc.frequency.setTargetAtTime(note(high), t + seconds * 0.3, seconds * 0.35);
      });
      const shut = phoneme.stop ? seconds * phoneme.stop : 0;
      if (shut > 0) {
        this.voiced.gain.setTargetAtTime(phoneme.voice * loud * 0.4, t, 0.006);
        this.breath.gain.setTargetAtTime(0, t, 0.004);
      }
      this.voiced.gain.setTargetAtTime(phoneme.voice * loud, t + shut, move / 3);
      this.breath.gain.setTargetAtTime(phoneme.breath * loud * 0.55, t + shut, 0.006);
      // A pop is over at once.
      if (shut > 0) this.breath.gain.setTargetAtTime(0, t + shut + 0.012, 0.01);
    }
    this.voiced.gain.setTargetAtTime(0, at + last.at + last.seconds, 0.02);
    this.breath.gain.setTargetAtTime(0, at + last.at + last.seconds, 0.02);
  }
}
