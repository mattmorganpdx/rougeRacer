import type { CarState } from '../car/types';
import type { Racer } from '../race/racers';
import { type EngineStyle, engineStyle, engineTone, nextGear } from './car-tone';
import { type Placement, cameraEars, placeSound } from './placement';
import { midiToHz } from './song';
import { type Candidate, RELEASE, VoicePool } from './voice-pool';

export type Rival = Readonly<Pick<Racer, 'id' | 'spec' | 'car' | 'input'>>;

export const ENGINE_VOICES = 4;
const ENGINE_REACH = { near: 8, far: 70 };
/** Showtime carries further than an engine: it is a light show. */
const SHIMMER_REACH = { near: 16, far: 110 };

const GLIDE = 0.035;
const FADE_IN = 0.05;
/** The gain has fallen by 52 dB when the voice changes hands. */
const FADE_OUT = RELEASE / 6;

const ENGINE_LEVEL = 0.085;
const SHIMMER_LEVEL = 0.05;
/** D and A, which sit over every chord of the song. The detuned pairs beat against each other, and that is the shimmer. */
const SHIMMER_NOTES: readonly [midi: number, cents: number][] = [[86, -6], [86, 6], [93, -5], [93, 5]];

function gainNode(ctx: BaseAudioContext, value: number): GainNode {
  const g = ctx.createGain();
  g.gain.value = value;
  return g;
}

/** A rival's engine: half the oscillators of the player's. */
class EngineVoice {
  private owner: string | null = null;
  private gear = 0;
  private style!: EngineStyle;
  private saw: OscillatorNode;
  private sub: OscillatorNode;
  private subGain: GainNode;
  private filter: BiquadFilterNode;
  private gain: GainNode;
  private panner: StereoPannerNode;

  constructor(ctx: BaseAudioContext, out: AudioNode) {
    this.panner = ctx.createStereoPanner();
    this.gain = gainNode(ctx, 0);
    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.connect(this.gain).connect(this.panner).connect(out);
    this.saw = ctx.createOscillator();
    this.saw.type = 'sawtooth';
    this.saw.connect(this.filter);
    this.sub = ctx.createOscillator();
    this.sub.type = 'square';
    this.subGain = gainNode(ctx, 0);
    this.sub.connect(this.subGain).connect(this.filter);
    this.saw.start();
    this.sub.start();
  }

  update(now: number, { id, spec, car, input }: Rival, at: Placement): void {
    const taken = id !== this.owner;
    if (taken) {
      this.owner = id;
      this.gear = 0;
      this.style = engineStyle(spec);
    }
    const { style } = this;
    const speed = Math.abs(car.speed);
    this.gear = nextGear(this.gear, speed);
    const tone = engineTone(this.gear, speed, input.throttle);
    const hz = tone.hz * style.pitch * at.doppler;
    // A new owner starts from its own note; gliding from the last one's would be heard as a swoop.
    const set = (param: AudioParam, value: number) => {
      if (taken) param.cancelScheduledValues(now).setValueAtTime(value, now);
      else param.setTargetAtTime(value, now, GLIDE);
    };
    if (taken) {
      set(this.subGain.gain, style.sub);
      set(this.filter.Q, style.bite);
    }
    set(this.saw.frequency, hz);
    set(this.sub.frequency, hz / 2);
    // Air takes the top off a distant engine first.
    set(this.filter.frequency, tone.cutoff * style.bright * (0.4 + 0.6 * at.gain));
    set(this.panner.pan, at.pan);
    this.gain.gain.setTargetAtTime(ENGINE_LEVEL * tone.level * at.gain, now, FADE_IN);
  }

  release(now: number): void {
    this.gain.gain.setTargetAtTime(0, now, FADE_OUT);
  }

  /** The fade is over; even the same car coming back is a fresh start. */
  free(): void {
    this.owner = null;
  }
}

class ShimmerVoice {
  private gain: GainNode;
  private panner: StereoPannerNode;

  constructor(ctx: BaseAudioContext, out: AudioNode) {
    this.panner = ctx.createStereoPanner();
    this.gain = gainNode(ctx, 0);
    this.gain.connect(this.panner).connect(out);
    for (const [midi, cents] of SHIMMER_NOTES) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = midiToHz(midi);
      osc.detune.value = cents;
      osc.connect(this.gain);
      osc.start();
    }
  }

  update(now: number, at: Placement): void {
    this.panner.pan.setTargetAtTime(at.pan, now, GLIDE);
    this.gain.gain.setTargetAtTime(SHIMMER_LEVEL * at.gain, now, 0.15);
  }

  release(now: number): void {
    this.gain.gain.setTargetAtTime(0, now, FADE_OUT);
  }
}

/** The rest of the field, as heard from the chase camera. A fixed set of voices goes to whoever is nearest. */
export class RivalVoices {
  private engines: EngineVoice[];
  private enginePool = new VoicePool(ENGINE_VOICES, ENGINE_REACH.far);
  private shimmer: ShimmerVoice;
  private shimmerPool = new VoicePool(1, SHIMMER_REACH.far);

  constructor(ctx: BaseAudioContext, engineOut: AudioNode, shimmerOut: AudioNode) {
    this.engines = Array.from({ length: ENGINE_VOICES }, () => new EngineVoice(ctx, engineOut));
    this.shimmer = new ShimmerVoice(ctx, shimmerOut);
  }

  update(now: number, player: Readonly<CarState>, rivals: readonly Rival[]): void {
    const ear = cameraEars(player);
    const near = new Map<string, { rival: Rival; at: Placement }>();
    const engines: Candidate[] = [];
    const boosting: Candidate[] = [];
    for (const rival of rivals) {
      const at = placeSound(ear, rival.car, ENGINE_REACH);
      near.set(rival.id, { rival, at });
      const candidate = { id: rival.id, distance: at.distance };
      engines.push(candidate);
      if (rival.car.showtime > 0) boosting.push(candidate);
    }

    this.enginePool.update(now, engines).forEach(({ owner, open }, i) => {
      const heard = open && owner !== null ? near.get(owner) : undefined;
      if (heard) this.engines[i].update(now, heard.rival, heard.at);
      else if (owner !== null) this.engines[i].release(now);
      else this.engines[i].free();
    });

    const [{ owner, open }] = this.shimmerPool.update(now, boosting);
    const star = open && owner !== null ? near.get(owner) : undefined;
    if (star) this.shimmer.update(now, placeSound(ear, star.rival.car, SHIMMER_REACH));
    else if (owner !== null) this.shimmer.release(now);
  }
}
