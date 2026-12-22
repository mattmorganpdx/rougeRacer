import type { CarState } from '../car/types';
import { CarVoice } from './car-voice';
import { Instruments, gatedImpulse, type Outs } from './instruments';
import type { Mix } from './mix';
import { STEP_SECONDS, songStep, type SongNote } from './song';
import { StepClock } from './step-clock';
import { STINGERS, type Stinger, type StingerName } from './stingers';

/** Long enough to ride out a slow frame, short enough that phase changes feel immediate. */
const LOOKAHEAD = 0.2;

/** Linear up to `KNEE`, then bends towards 1 without reaching it, so stacked sounds can't clip. */
const KNEE = 0.8;
const CEILING = 0.98;
const SHAPER_RANGE = 4;

function softClipCurve(): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(8193);
  for (let i = 0; i < curve.length; i++) {
    const x = ((i / (curve.length - 1)) * 2 - 1) * SHAPER_RANGE;
    const over = Math.max(0, Math.abs(x) - KNEE);
    const room = CEILING - KNEE;
    curve[i] = Math.sign(x) * (Math.min(Math.abs(x), KNEE) + room * Math.tanh(over / room));
  }
  return curve;
}

/**
 * The whole sound graph. Takes explicit times and any BaseAudioContext, so it can also be rendered
 * offline (`scripts/audio-check.mjs`).
 */
export class AudioRig {
  private instruments: Instruments;
  private car: CarVoice;
  private clock = new StepClock(STEP_SECONDS, LOOKAHEAD);
  private playing = false;

  private master: GainNode;
  private musicFilter: BiquadFilterNode;
  private musicLevel: GainNode;
  private musicDuck: GainNode;
  private chorusLevel: GainNode;
  private carLevel: GainNode;
  private layers: Record<SongNote['layer'], Outs>;
  private cues: Outs;

  constructor(private ctx: BaseAudioContext) {
    const gain = (value: number, to: AudioNode) => {
      const g = ctx.createGain();
      g.gain.value = value;
      g.connect(to);
      return g;
    };

    this.master = gain(0, ctx.destination);
    const clipper = ctx.createWaveShaper();
    clipper.curve = softClipCurve();
    clipper.connect(this.master);
    const bus = gain(1 / SHAPER_RANGE, clipper);

    this.carLevel = gain(0, bus);
    this.car = new CarVoice(ctx, this.carLevel);

    this.musicDuck = gain(1, bus);
    this.musicLevel = gain(0, this.musicDuck);
    this.musicFilter = ctx.createBiquadFilter();
    this.musicFilter.type = 'lowpass';
    this.musicFilter.frequency.value = 18000;
    this.musicFilter.connect(this.musicLevel);

    this.chorusLevel = gain(0, this.musicFilter);
    this.layers = { base: this.withEffects(this.musicFilter), chorus: this.withEffects(this.chorusLevel) };
    this.instruments = new Instruments(ctx);
    this.cues = { ...this.withEffects(bus), dry: bus };
  }

  /** Effects are per layer so the chorus layer's echoes are muted along with it. */
  private withEffects(to: AudioNode): Outs {
    const { ctx } = this;
    const gate = ctx.createConvolver();
    gate.buffer = gatedImpulse(ctx, 0.24);
    const gateReturn = ctx.createGain();
    gateReturn.gain.value = 0.4;
    gate.connect(gateReturn).connect(to);

    const echo = ctx.createDelay(1);
    echo.delayTime.value = STEP_SECONDS * 3;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.35;
    echo.connect(feedback).connect(echo);
    echo.connect(to);
    return { dry: to, gate, echo };
  }

  setMaster(now: number, level: number): void {
    this.master.gain.setTargetAtTime(level, now, 0.02);
  }

  setMix(now: number, mix: Mix): void {
    this.musicLevel.gain.setTargetAtTime(0.62 * mix.music, now, 0.08);
    this.musicFilter.frequency.setTargetAtTime(mix.cutoff, now, 0.08);
    this.carLevel.gain.setTargetAtTime(mix.car, now, 0.08);
    this.chorusLevel.gain.setTargetAtTime(mix.chorus, now, mix.chorus > 0 ? 0.015 : 0.15);
  }

  /** Play the song from bar 1. */
  startMusic(at: number): void {
    this.clock.start(at);
    this.playing = true;
  }

  stopMusic(): void {
    this.playing = false;
  }

  get musicPlaying(): boolean {
    return this.playing;
  }

  /** Schedule whatever the song needs next. Call more often than the lookahead. */
  pump(now: number): void {
    if (!this.playing) return;
    for (const { step, time } of this.clock.due(now)) {
      for (const note of songStep(step)) this.playNote(note, time);
    }
  }

  private playNote({ voice, layer, midi, steps, velocity }: SongNote, t: number): void {
    const out = this.layers[layer];
    const seconds = steps * STEP_SECONDS;
    switch (voice) {
      case 'kick':
        return this.instruments.kick(t, velocity, out);
      case 'snare':
        return this.instruments.snare(t, velocity, out);
      case 'hat':
        return this.instruments.hat(t, velocity, false, out);
      case 'openHat':
        return this.instruments.hat(t, velocity, true, out);
      case 'tom':
        return this.instruments.tom(t, midi, velocity, out);
      case 'clap':
        return this.instruments.clap(t, velocity, out);
      case 'tambourine':
        return this.instruments.tambourine(t, velocity, out);
      case 'bass':
        return this.instruments.bass(t, midi, seconds, velocity, out);
      case 'arp':
        return this.instruments.arp(t, midi, velocity, out);
      case 'pad':
        return this.instruments.pad(t, midi, seconds, velocity, out);
      case 'lead':
        return this.instruments.lead(t, midi, seconds, velocity, out);
    }
  }

  sting(now: number, name: StingerName): void {
    const { notes, duck }: Stinger = STINGERS[name];
    for (const n of notes) this.instruments[n.sound](now + n.at, n.midi, n.seconds, n.velocity, this.cues);
    if (duck) {
      const g = this.musicDuck.gain;
      g.cancelScheduledValues(now);
      g.setTargetAtTime(0.3, now, 0.03);
      g.setTargetAtTime(1, now + duck, 0.25);
    }
    if (name === 'showtime') this.instruments.whoosh(now, this.cues);
  }

  /** `speed` is how fast the car met the wall, m/s. */
  wallHit(now: number, speed: number): void {
    this.instruments.thump(now, Math.min(1, 0.3 + speed / 25), this.cues);
  }

  updateCar(now: number, car: CarState, throttle: number): void {
    this.car.update(now, car, throttle);
  }
}
