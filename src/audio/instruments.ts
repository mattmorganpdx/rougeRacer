import { midiToHz } from './song';

/** Where a voice goes: its dry output plus optional effect sends. */
export interface Outs {
  dry: AudioNode;
  /** Gated reverb. */
  gate?: AudioNode;
  /** Tempo-synced echo. */
  echo?: AudioNode;
}

const SILENT = 0.0001;

/** Small deterministic noise source, so every run sounds (and measures) the same. */
function lfsr(seed: number): () => number {
  let s = seed;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 2 ** 31 - 1;
  };
}

export function noiseBuffer(ctx: BaseAudioContext, seconds: number): AudioBuffer {
  const buffer = ctx.createBuffer(1, Math.ceil(seconds * ctx.sampleRate), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  const rand = lfsr(0x5eed);
  for (let i = 0; i < data.length; i++) data[i] = rand();
  return buffer;
}

/** The 80s drum sound: a dense room that is cut dead instead of decaying. */
export function gatedImpulse(ctx: BaseAudioContext, seconds: number): AudioBuffer {
  const buffer = ctx.createBuffer(2, Math.ceil(seconds * ctx.sampleRate), ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    const rand = lfsr(0xabcd + ch);
    for (let i = 0; i < data.length; i++) {
      const t = i / data.length;
      data[i] = rand() * (1 - 0.45 * t) * Math.min(1, (1 - t) / 0.06);
    }
  }
  return buffer;
}

function send(node: AudioNode, to: AudioNode | undefined, level: number): void {
  if (!to) return;
  const g = node.context.createGain();
  g.gain.value = level;
  node.connect(g).connect(to);
}

/** Every one-shot sound. Each call builds a few nodes that free themselves once the note has ended. */
export class Instruments {
  private noise: AudioBuffer;

  constructor(private ctx: BaseAudioContext) {
    this.noise = noiseBuffer(ctx, 1);
  }

  private osc(type: OscillatorType, hz: number, t: number, end: number, to: AudioNode, detune = 0): OscillatorNode {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(hz, t);
    o.detune.value = detune;
    o.connect(to);
    o.start(t);
    o.stop(end);
    return o;
  }

  private hiss(t: number, end: number, to: AudioNode): void {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    src.connect(to);
    // Vary the offset so repeated hits don't sound stamped out.
    src.start(t, (t * 7.3) % 1);
    src.stop(end);
  }

  private filter(type: BiquadFilterType, hz: number, q = 0.7): BiquadFilterNode {
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = hz;
    f.Q.value = q;
    return f;
  }

  /** Fast attack, exponential decay to silence at `end`. */
  private pluck(t: number, peak: number, end: number, attack = 0.002): GainNode {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(SILENT, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(SILENT, end);
    return g;
  }

  /** Attack, hold at `peak`, linear release that finishes at `end`. */
  private hold(t: number, peak: number, end: number, attack: number, release: number): GainNode {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.setValueAtTime(peak, Math.max(t + attack, end - release));
    g.gain.linearRampToValueAtTime(0, end);
    return g;
  }

  kick(t: number, v: number, out: Outs): void {
    const end = t + 0.32;
    const g = this.pluck(t, 0.6 * v, end);
    g.connect(out.dry);
    const o = this.osc('sine', 165, t, end, g);
    o.frequency.exponentialRampToValueAtTime(48, t + 0.09);
  }

  snare(t: number, v: number, out: Outs): void {
    const end = t + 0.18;
    const g = this.pluck(t, 0.3 * v, end);
    g.connect(out.dry);
    send(g, out.gate, 0.9);
    const hp = this.filter('highpass', 1300);
    hp.connect(g);
    this.hiss(t, end, hp);
    const body = this.pluck(t, 0.3 * v, t + 0.12);
    body.connect(out.dry);
    this.osc('triangle', 215, t, t + 0.12, body).frequency.exponentialRampToValueAtTime(160, t + 0.08);
  }

  tom(t: number, midi: number, v: number, out: Outs): void {
    const end = t + 0.28;
    const hz = midiToHz(midi);
    const g = this.pluck(t, 0.55 * v, end);
    g.connect(out.dry);
    send(g, out.gate, 0.5);
    this.osc('sine', hz * 1.7, t, end, g).frequency.exponentialRampToValueAtTime(hz, t + 0.1);
  }

  hat(t: number, v: number, open: boolean, out: Outs): void {
    const end = t + (open ? 0.22 : 0.05);
    const g = this.pluck(t, 0.24 * v, end);
    g.connect(out.dry);
    const hp = this.filter('highpass', 7500);
    hp.connect(g);
    this.hiss(t, end, hp);
  }

  clap(t: number, v: number, out: Outs): void {
    const bp = this.filter('bandpass', 1700, 1.1);
    for (const [offset, length] of [[0, 0.02], [0.012, 0.02], [0.024, 0.15]]) {
      const g = this.pluck(t + offset, 0.6 * v, t + offset + length);
      bp.connect(g).connect(out.dry);
      send(g, out.gate, 0.5);
    }
    this.hiss(t, t + 0.2, bp);
  }

  tambourine(t: number, v: number, out: Outs): void {
    const g = this.pluck(t, 0.16 * v, t + 0.07);
    g.connect(out.dry);
    const bp = this.filter('bandpass', 9500, 2);
    bp.connect(g);
    this.hiss(t, t + 0.07, bp);
  }

  bass(t: number, midi: number, seconds: number, v: number, out: Outs): void {
    const end = t + seconds;
    const hz = midiToHz(midi);
    const g = this.hold(t, 0.19 * v, end, 0.004, 0.04);
    const lp = this.filter('lowpass', 300, 5);
    lp.frequency.setValueAtTime(1500 * v, t);
    lp.frequency.exponentialRampToValueAtTime(320, t + 0.14);
    lp.connect(g).connect(out.dry);
    this.osc('sawtooth', hz, t, end, lp);
    this.osc('square', hz, t, end, lp, 7);
  }

  arp(t: number, midi: number, v: number, out: Outs): void {
    const end = t + 0.2;
    const g = this.pluck(t, 0.2 * v, end, 0.004);
    g.connect(out.dry);
    send(g, out.echo, 0.35);
    const lp = this.filter('lowpass', 2600, 2);
    lp.connect(g);
    this.osc('square', midiToHz(midi), t, end, lp);
  }

  pad(t: number, midi: number, seconds: number, v: number, out: Outs): void {
    // The tail overlaps the next chord's attack so the pad never gaps.
    const end = t + seconds + 0.25;
    const g = this.hold(t, 0.06 * v, end, 0.25, 0.3);
    const lp = this.filter('lowpass', 900, 0.8);
    lp.frequency.setValueAtTime(900, t);
    lp.frequency.linearRampToValueAtTime(1900, t + seconds * 0.6);
    lp.connect(g).connect(out.dry);
    const hz = midiToHz(midi);
    this.osc('sawtooth', hz, t, end, lp, -9);
    this.osc('sawtooth', hz, t, end, lp, 9);
  }

  lead(t: number, midi: number, seconds: number, v: number, out: Outs): void {
    const end = t + seconds;
    const hz = midiToHz(midi);
    const g = this.hold(t, 0.12 * v, end, 0.008, 0.05);
    g.connect(out.dry);
    send(g, out.echo, 0.4);
    const lp = this.filter('lowpass', 4200, 1);
    lp.connect(g);
    const voices = [
      this.osc('sawtooth', hz, t, end, lp, -6),
      this.osc('sawtooth', hz, t, end, lp, 6),
      this.osc('square', hz / 2, t, end, lp),
    ];
    const depth = this.ctx.createGain();
    depth.gain.setValueAtTime(0, t);
    depth.gain.linearRampToValueAtTime(14, t + Math.min(seconds, 0.4));
    this.osc('sine', 5.6, t, end, depth);
    for (const o of voices) depth.connect(o.detune);
  }

  /** Swells up and stays until it is stopped. */
  sustain(t: number, midi: number, out: Outs): { osc: OscillatorNode[]; level: GainNode; midi: number } {
    const level = this.ctx.createGain();
    level.gain.setValueAtTime(0, t);
    level.gain.setTargetAtTime(0.055, t, 0.18);
    level.connect(out.dry);
    send(level, out.echo, 0.4);
    const lp = this.filter('lowpass', 900, 3);
    lp.frequency.setTargetAtTime(3600, t, 1.2);
    lp.connect(level);
    const osc = [-8, 8].map((detune) => {
      const o = this.ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(midiToHz(midi), t);
      o.detune.value = detune;
      o.connect(lp);
      o.start(t);
      return o;
    });
    return { osc, level, midi };
  }

  beep(t: number, midi: number, seconds: number, v: number, out: Outs): void {
    const g = this.hold(t, 0.22 * v, t + seconds, 0.004, 0.02);
    g.connect(out.dry);
    this.osc('square', midiToHz(midi), t, t + seconds, g);
  }

  bell(t: number, midi: number, seconds: number, v: number, out: Outs): void {
    const hz = midiToHz(midi);
    const g = this.pluck(t, 0.34 * v, t + seconds, 0.003);
    g.connect(out.dry);
    send(g, out.echo, 0.3);
    this.osc('sine', hz, t, t + seconds, g);
    const ring = this.pluck(t, 0.1 * v, t + seconds * 0.5, 0.003);
    ring.connect(out.dry);
    this.osc('sine', hz * 2.76, t, t + seconds * 0.5, ring);
  }

  brass(t: number, midi: number, seconds: number, v: number, out: Outs): void {
    const end = t + seconds;
    const g = this.hold(t, 0.1 * v, end, 0.015, Math.min(0.25, seconds / 2));
    const lp = this.filter('lowpass', 600, 1);
    lp.frequency.setValueAtTime(600, t);
    lp.frequency.linearRampToValueAtTime(3200, t + 0.05);
    lp.frequency.linearRampToValueAtTime(1500, end);
    lp.connect(g).connect(out.dry);
    const hz = midiToHz(midi);
    this.osc('sawtooth', hz, t, end, lp, -8);
    this.osc('sawtooth', hz, t, end, lp, 8);
  }

  /** Wall impact. `v` 0..1 is how hard. */
  thump(t: number, v: number, out: Outs): void {
    const end = t + 0.35;
    const g = this.pluck(t, 0.9 * v, end);
    g.connect(out.dry);
    this.osc('sine', 130, t, end, g).frequency.exponentialRampToValueAtTime(38, t + 0.16);
    const crunch = this.pluck(t, 0.7 * v, t + 0.16);
    crunch.connect(out.dry);
    const lp = this.filter('lowpass', 700 + 1600 * v);
    lp.connect(crunch);
    this.hiss(t, t + 0.16, lp);
  }

  /** Two cars meeting: bodywork, so shorter, higher and more hollow than a wall. `v` 0..1 is how hard. */
  bump(t: number, v: number, pan: number, to: AudioNode): void {
    const out = this.ctx.createStereoPanner();
    out.pan.value = pan;
    out.connect(to);
    const g = this.pluck(t, 0.42 * v, t + 0.2);
    g.connect(out);
    this.osc('sine', 190, t, t + 0.2, g).frequency.exponentialRampToValueAtTime(62, t + 0.09);
    const crunch = this.pluck(t, 0.5 * v, t + 0.09);
    crunch.connect(out);
    const bp = this.filter('bandpass', 700 + 900 * v, 1.2);
    bp.connect(crunch);
    this.hiss(t, t + 0.09, bp);
  }

  /** Upward noise sweep that opens Showtime. */
  whoosh(t: number, out: Outs): void {
    const end = t + 0.9;
    const g = this.hold(t, 0.22, end, 0.12, 0.7);
    g.connect(out.dry);
    const bp = this.filter('bandpass', 500, 1.2);
    bp.frequency.setValueAtTime(500, t);
    bp.frequency.exponentialRampToValueAtTime(7000, t + 0.5);
    bp.connect(g);
    this.hiss(t, end, bp);
  }
}
