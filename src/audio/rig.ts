import type { CarState } from '../car/types';
import type { EngineStyle } from './car-tone';
import { CarVoice } from './car-voice';
import type { Hit } from './contact-hit';
import { Instruments, gatedImpulse, type Outs } from './instruments';
import type { Mix } from './mix';
import { CUE_GRID, type PlaceCue, placeStinger } from './place-cues';
import { type Rival, RivalVoices } from './rival-voices';
import { type Key, midiToHz, type Song, type SongNote, type Voice } from './song';
import { gateStinger, heldNote } from './stage-cues';
import { StepClock } from './step-clock';
import { type Stinger, type StingerName, type Stingers, stingersFor } from './stingers';

/** Long enough to ride out a slow frame, short enough that phase changes feel immediate. */
const LOOKAHEAD = 0.2;

/** Linear up to `KNEE`, then bends towards 1 without reaching it, so stacked sounds can't clip. */
const KNEE = 0.8;
const CEILING = 0.98;
const SHAPER_RANGE = 4;
/** What the player hears of each, 0..1. */
export interface Volumes {
  music: number;
  /** Everything but the music and the voices: cars, cues and knocks. */
  effects: number;
  /** Rex and SYNTHIA. */
  voice: number;
}

/** Headroom for the field. At 1 the song's loudest hits and the player's car already reach the knee by themselves. */
const TRIM = 0.95;

/** What is left of the music while one of them talks. Less of a step back than for a fanfare: they talk a lot. */
export const TALK_DUCK = 0.5;

/** Those that go with Rex and SYNTHIA rather than with the race. */
const SPOKEN: ReadonlySet<StingerName> = new Set(['bulletin']);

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
  private rivals: RivalVoices;
  private song!: Song;
  private stingers!: Stingers;
  private clock!: StepClock;
  private playing = false;
  /** Who of the band is playing, chorus layer aside; null for everybody. */
  private band: ReadonlySet<Voice> | null = null;
  /** The note being held, and what stops it. */
  private held: { osc: OscillatorNode[]; level: GainNode; midi: number } | null = null;

  private master: GainNode;
  private musicFilter: BiquadFilterNode;
  private musicLevel: GainNode;
  private musicDuck: GainNode;
  /** The same for the voices, apart from the other so that neither ends the other. */
  private talkDuck: GainNode;
  private chorusLevel: GainNode;
  private carLevel: GainNode;
  private rivalLevel: GainNode;
  private shimmerLevel: GainNode;
  private contactLevel: GainNode;
  private layers: Record<SongNote['layer'], Outs>;
  private cues: Outs;
  private voices: Outs;
  private volumes: Record<keyof Volumes, GainNode>;
  /** Where to connect anything the MCs say: it has their volume, and what `duck` does leaves it alone. */
  readonly voice: AudioNode;

  /** The echoes, which keep time with the song. */
  private echoes: DelayNode[] = [];
  /** The room that the gated reverbs are of. */
  private room: AudioBuffer | null = null;

  /** `later` gets the slow parts, which can wait for a frame or two each: until then there is no room round the drums. At once by default. */
  constructor(
    private ctx: BaseAudioContext,
    song: Song,
    private later: (chore: () => void) => void = (chore) => chore(),
  ) {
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
    const bus = gain(TRIM / SHAPER_RANGE, clipper);

    this.volumes = { music: gain(1, bus), effects: gain(1, bus), voice: gain(1, bus) };
    const { music, effects, voice } = this.volumes;
    this.voice = voice;

    this.carLevel = gain(0, effects);
    this.car = new CarVoice(ctx, this.carLevel);
    this.rivalLevel = gain(0, effects);
    this.shimmerLevel = gain(0, effects);
    this.contactLevel = gain(0, effects);
    this.rivals = new RivalVoices(ctx, this.rivalLevel, this.shimmerLevel);

    this.talkDuck = gain(1, music);
    this.musicDuck = gain(1, this.talkDuck);
    this.musicLevel = gain(0, this.musicDuck);
    this.musicFilter = ctx.createBiquadFilter();
    this.musicFilter.type = 'lowpass';
    this.musicFilter.frequency.value = 18000;
    this.musicFilter.connect(this.musicLevel);

    this.chorusLevel = gain(0, this.musicFilter);
    this.layers = { base: this.withEffects(this.musicFilter), chorus: this.withEffects(this.chorusLevel) };
    this.instruments = new Instruments(ctx);
    this.cues = this.withEffects(effects);
    this.voices = this.withEffects(voice);
    this.setSong(0, song);
  }

  /** Effects are per layer so the chorus layer's echoes are muted along with it. */
  private withEffects(to: AudioNode): Outs {
    const { ctx } = this;
    const gate = ctx.createConvolver();
    this.later(() => (gate.buffer = this.room ??= gatedImpulse(ctx, 0.24)));
    const gateReturn = ctx.createGain();
    gateReturn.gain.value = 0.4;
    gate.connect(gateReturn).connect(to);

    const echo = ctx.createDelay(1);
    this.echoes.push(echo);
    const feedback = ctx.createGain();
    feedback.gain.value = 0.35;
    echo.connect(feedback).connect(echo);
    echo.connect(to);
    return { dry: to, gate, echo };
  }

  setMaster(now: number, level: number): void {
    this.master.gain.setTargetAtTime(level, now, 0.02);
  }

  setVolumes(now: number, volumes: Volumes): void {
    for (const name of ['music', 'effects', 'voice'] as const) this.volumes[name].gain.setTargetAtTime(volumes[name], now, 0.02);
  }

  setMix(now: number, mix: Mix): void {
    this.musicLevel.gain.setTargetAtTime(0.62 * mix.music, now, 0.08);
    this.musicFilter.frequency.setTargetAtTime(mix.cutoff, now, 0.08);
    this.carLevel.gain.setTargetAtTime(mix.car, now, 0.08);
    this.rivalLevel.gain.setTargetAtTime(mix.rivals, now, 0.08);
    this.shimmerLevel.gain.setTargetAtTime(mix.shimmer, now, 0.08);
    this.contactLevel.gain.setTargetAtTime(mix.contact, now, 0.08);
    this.chorusLevel.gain.setTargetAtTime(mix.chorus, now, mix.chorus > 0 ? 0.015 : 0.15);
  }

  /** Changes what `startMusic` plays, and the key of everything else. Music that is playing goes straight over to it. */
  setSong(now: number, song: Song): void {
    if (song === this.song) return;
    this.song = song;
    this.stingers = stingersFor(song.key);
    this.clock = new StepClock(song.stepSeconds, LOOKAHEAD);
    for (const echo of this.echoes) echo.delayTime.setValueAtTime(song.stepSeconds * 3, now);
    if (this.playing) this.startMusic(now + 0.03);
  }

  /** Play the song from bar 1, or if that was a while ago from wherever it would have got to. */
  startMusic(at: number): void {
    this.clock.start(at);
    this.playing = true;
  }

  stopMusic(): void {
    this.playing = false;
  }

  /** Only these from now on, as far as the notes are not on their way yet. */
  setBand(band: ReadonlySet<Voice> | null): void {
    this.band = band;
  }

  get musicPlaying(): boolean {
    return this.playing;
  }

  /** Schedule whatever the song needs next. Call more often than the lookahead. */
  pump(now: number): void {
    if (!this.playing) return;
    for (const { step, time } of this.clock.due(now)) {
      for (const note of this.song.notesAt(step)) {
        if (!this.band || note.layer === 'chorus' || this.band.has(note.voice)) this.playNote(note, time);
      }
    }
  }

  private playNote({ voice, layer, midi, steps, velocity }: SongNote, t: number): void {
    const out = this.layers[layer];
    const seconds = steps * this.song.stepSeconds;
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
      case 'brass':
        return this.instruments.brass(t, midi, seconds, velocity, out);
      case 'lead':
        return this.instruments.lead(t, midi, seconds, velocity, out);
    }
  }

  sting(now: number, name: StingerName): void {
    this.play(now, this.stingers[name], SPOKEN.has(name) ? this.voices : this.cues);
    if (name === 'showtime') this.instruments.whoosh(now, this.cues);
  }

  /** Waits for the song: up to an eighth note for a place, up to a beat for the lead. */
  placeCue(now: number, cue: PlaceCue): void {
    const { step, time } = this.playing ? this.clock.next(now, CUE_GRID[cue]) : { step: 0, time: now };
    this.play(time, placeStinger(cue, this.song, step));
  }

  /** A gate of a bonus stage, on the next sixteenth. */
  gate(now: number, lane: number, result: 'perfect' | 'good'): void {
    const { step, time } = this.playing ? this.clock.next(now, 1) : { step: 0, time: now };
    this.play(time, gateStinger(this.song, step, lane, result));
  }

  /** Holds a note for as long as this is called with `on`, going along with the chords. */
  hold(now: number, on: boolean): void {
    if (!on) {
      if (!this.held) return;
      this.held.level.gain.setTargetAtTime(0, now, 0.05);
      for (const o of this.held.osc) o.stop(now + 0.4);
      this.held = null;
      return;
    }
    const midi = heldNote(this.song, this.playing ? this.clock.next(now, 1).step : 0);
    this.held ??= this.instruments.sustain(now, midi, this.cues);
    if (midi === this.held.midi) return;
    this.held.midi = midi;
    for (const o of this.held.osc) o.frequency.setTargetAtTime(midiToHz(midi), now, 0.03);
  }

  private play(at: number, { notes, duck }: Stinger, out = this.cues): void {
    for (const n of notes) this.instruments[n.sound](at + n.at, n.midi, n.seconds, n.velocity, out);
    if (duck) this.duck(at, duck);
  }

  /** The music steps back for so many seconds. */
  duck(at: number, seconds: number): void {
    const g = this.musicDuck.gain;
    g.cancelScheduledValues(at);
    g.setTargetAtTime(0.3, at, 0.03);
    g.setTargetAtTime(1, at + seconds, 0.25);
  }

  /** One of the MCs talks for so many seconds, and the music steps back a little for it. */
  talkOver(at: number, seconds: number): void {
    const g = this.talkDuck.gain;
    g.cancelScheduledValues(at);
    g.setTargetAtTime(TALK_DUCK, at, 0.05);
    g.setTargetAtTime(1, at + seconds, 0.2);
  }

  talkDone(at: number): void {
    const g = this.talkDuck.gain;
    g.cancelScheduledValues(at);
    g.setTargetAtTime(1, at, 0.12);
  }

  get key(): Key {
    return this.song.key;
  }

  /** `speed` is how fast the car met the wall, m/s. */
  wallHit(now: number, speed: number): void {
    this.instruments.thump(now, Math.min(1, 0.3 + speed / 25), this.cues);
  }

  contact(now: number, { strength, pan }: Hit): void {
    this.instruments.bump(now, strength, pan, this.contactLevel);
  }

  updateRivals(now: number, player: Readonly<CarState>, rivals: readonly Rival[]): void {
    this.rivals.update(now, player, rivals);
  }

  updateCar(now: number, car: Readonly<CarState>, throttle: number, style: EngineStyle): void {
    this.car.update(now, car, throttle, style);
  }
}
