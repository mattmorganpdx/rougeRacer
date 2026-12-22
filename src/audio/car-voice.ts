import type { CarState } from '../car/types';
import { AUTOMATIC_GEARS, type EngineStyle, engineTone, nextGear, squealLevel } from './car-tone';
import { noiseBuffer } from './instruments';

const GLIDE = 0.035;

/** The sounds that never stop: engine, tyres and the Showtime whine. Built once, then steered every frame. */
export class CarVoice {
  private gear = 0;
  private showtimeFrom: number | null = null;
  private oscs: { node: OscillatorNode; level: GainNode; ratio: number }[];
  private engineFilter: BiquadFilterNode;
  private engineGain: GainNode;
  private shiftGain: GainNode;
  private squealFilters: BiquadFilterNode[];
  private squealGain: GainNode;
  private whine: OscillatorNode;
  private whineGain: GainNode;

  constructor(ctx: BaseAudioContext, out: AudioNode) {
    const gain = (value: number) => {
      const g = ctx.createGain();
      g.gain.value = value;
      return g;
    };

    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineGain = gain(0);
    this.shiftGain = gain(1);
    this.engineFilter.connect(this.engineGain).connect(this.shiftGain).connect(out);
    const layers: [OscillatorType, number, number, number][] = [
      ['sawtooth', 1, 0, 0.5],
      ['sawtooth', 1, 14, 0.4],
      ['square', 0.5, 0, 0.45],
      ['triangle', 3, -5, 0.2],
    ];
    this.oscs = layers.map(([type, ratio, detune, level]) => {
      const node = ctx.createOscillator();
      node.type = type;
      node.detune.value = detune;
      const out = gain(level);
      node.connect(out).connect(this.engineFilter);
      node.start();
      return { node, level: out, ratio };
    });

    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer(ctx, 2);
    noise.loop = true;
    this.squealGain = gain(0);
    this.squealGain.connect(out);
    this.squealFilters = [0, 1].map(() => {
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 14;
      noise.connect(bp).connect(this.squealGain);
      return bp;
    });
    noise.start();

    this.whine = ctx.createOscillator();
    this.whine.type = 'triangle';
    this.whineGain = gain(0);
    this.whine.connect(this.whineGain).connect(out);
    this.whine.start();
  }

  update(now: number, car: Readonly<CarState>, throttle: number, style: EngineStyle): void {
    const speed = Math.abs(car.speed);
    const manual = car.gear > 0;
    const gear = manual ? car.gear - 1 : nextGear(this.gear, speed);
    if (gear !== this.gear) {
      // Lift for a moment, as if off the power while the gear goes in.
      this.shiftGain.gain.setTargetAtTime(0.35, now, 0.012);
      this.shiftGain.gain.setTargetAtTime(1, now + 0.07, 0.03);
      this.gear = gear;
    }
    const tone = engineTone(gear, speed, throttle, manual ? style.gears : AUTOMATIC_GEARS);
    for (const { node, level, ratio } of this.oscs) {
      node.frequency.setTargetAtTime(tone.hz * style.pitch * ratio, now, GLIDE);
      // The octave below comes and goes with the size of the engine.
      if (ratio < 1) level.gain.setTargetAtTime(0.3 + 0.43 * style.sub, now, GLIDE);
    }
    this.engineFilter.Q.setTargetAtTime(1 + style.bite, now, GLIDE);
    this.engineFilter.frequency.setTargetAtTime(tone.cutoff * style.bright, now, GLIDE);
    this.engineGain.gain.setTargetAtTime(0.2 * tone.level, now, GLIDE);

    const squeal = squealLevel(car);
    const wobble = 1 + 0.04 * Math.sin(now * 23) + 0.03 * Math.sin(now * 37);
    const pitch = (780 + 320 * squeal) * wobble;
    this.squealFilters[0].frequency.setTargetAtTime(pitch, now, 0.03);
    this.squealFilters[1].frequency.setTargetAtTime(pitch * 1.52, now, 0.03);
    this.squealGain.gain.setTargetAtTime(0.65 * squeal, now, 0.05);

    if (car.showtime > 0) {
      this.showtimeFrom ??= now;
      const t = Math.min(1, (now - this.showtimeFrom) / 3);
      this.whine.frequency.setTargetAtTime(520 * 3 ** t, now, 0.04);
      this.whineGain.gain.setTargetAtTime(0.05, now, 0.15);
    } else {
      this.showtimeFrom = null;
      this.whineGain.gain.setTargetAtTime(0, now, 0.12);
    }
  }
}
