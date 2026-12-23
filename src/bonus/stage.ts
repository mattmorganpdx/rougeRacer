import { VIDEO_SONGS } from '../audio/songs/videos';
import type { CarInput } from '../car/types';
import type { EventBus } from '../core/events';
import { createRacers, type Racer } from '../race/racers';
import type { DriverDef } from '../race/roster';
import { surfaceY } from '../track/query';
import { makeChart } from './chart';
import { gradeOf, rewardFor, WORTH } from './grade';
import { BEAT_LENGTH, makeRibbon } from './ribbon';
import { type BonusResult, type BonusStage, type Judgement, LAYERS, RESYNC, type Ribbon, type StageDef, type StageScore } from './types';

/** Seconds before the song starts, for the venue to dissolve and the MCs to say what this is. */
export const SETTING_UP = 3.2;

/** Seconds before or after the beat that the car can be in the gate and still have been in time. */
export const WINDOW = { perfect: 0.06, good: 0.15 };
/** How far off the middle of the lane still counts as in it, in lanes. */
const IN_LANE = 0.35;

/** Steering that asks for the next lane over, and less than which the wheel has been let go. */
const PRESS = 0.15;
const RELEASE = 0.08;
/** Seconds until a wheel that is held over asks again, the first time and from then on. */
const REPEAT = { first: 0.22, next: 0.16 };
/** How firmly the lane pulls, 1/s. */
const MAGNET = 22;

/** Steering that holds a drift. */
const DRIFT_STEER = 0.3;
/** Seconds at either end of a bend that do not count. */
const HOLD_GRACE = { start: 0.4, end: 0.3 };
/** Of the rest, how much has to be held. */
const HELD = { perfect: 0.9, good: 0.5 };
/** What a bend is worth, in gates to the beat, and what it does for the combo. */
const HOLD_WEIGHT = 0.375;
const HOLD_COMBO = 4;
/** Radians the car hangs out by. */
const DRIFT_ANGLE = 0.5;

/** In a row for a Showtime, and how many beats that lasts. */
const FULL_COMBO = 16;
const SHOWTIME_BEATS = 8;
/** Hits to each layer of the song, and how many of them a miss costs. */
const HITS_PER_LAYER = 2;
const MISS_COST = 2;

/** Of what the clock is out by, how much is made up in a second, and the most it runs fast or slow by to do it. */
const CATCH_UP = { rate: 3, most: 0.15 };
/** Seconds in which the car rolls to a stop once the song is over. */
const ROLL_OUT = 3;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

const ribbons = new Map<StageDef, Ribbon>();

/** Always the same one for the same stage, so that whatever has been put up along it can stay for another go. */
function ribbonFor(def: StageDef): Ribbon {
  const song = VIDEO_SONGS[def.song];
  const ribbon = ribbons.get(def) ?? makeRibbon(def, song, makeChart(def, song));
  ribbons.set(def, ribbon);
  return ribbon;
}

/** Drive to the beat: the road brings the gates, the player picks the lane. */
export class VideoStage implements BonusStage {
  readonly id: string;
  readonly track: Ribbon;
  readonly racer: Racer;
  readonly gates: (Judgement | null)[];
  readonly holds: (Judgement | null)[];
  readonly score: StageScore = { perfect: 0, good: 0, miss: 0, combo: 0, bestCombo: 0, accuracy: 0, charge: 0 };
  time = -SETTING_UP;
  holding = false;
  layers = 0;
  result: BonusResult | null = null;

  /** Seconds the song that is being heard is ahead. */
  private lag = 0;
  private lane = 0;
  /** Metres right of the middle, and m/s that way. */
  private lateral = 0;
  private drift = 0;
  /** The way the wheel is held over, and seconds until that asks for another lane. */
  private pressed: -1 | 0 | 1 = 0;
  private repeatIn = 0;
  /** Index of the first gate and bend still to be judged. */
  private nextGate = 0;
  private nextHold = 0;
  /** How far off the beat the car was in the next gate, so far; null if it has not been. */
  private near: number | null = null;
  private held = 0;
  /** Hits towards the layers. */
  private power = 0;
  private showtimeLeft = 0;
  private dropped = false;
  private got = 0;
  private judged = 0;

  constructor(
    readonly def: StageDef,
    driver: DriverDef,
    private bus?: EventBus,
    readonly retake = false,
  ) {
    this.id = def.id;
    this.track = ribbonFor(def);
    const { chart } = this.track;
    [this.racer] = createRacers(this.track, driver, []);
    this.gates = chart.gates.map(() => null);
    this.holds = chart.holds.map(() => null);
    this.placeCar(0, 0);
  }

  get beat(): number {
    return this.time / this.track.chart.secondsPerBeat;
  }

  follow(heard: number): void {
    const lag = heard - this.time;
    this.lag = Math.abs(lag) < RESYNC ? lag : 0;
  }

  update(dt: number, input: CarInput): void {
    const made = dt * clamp(this.lag * CATCH_UP.rate, -CATCH_UP.most, CATCH_UP.most);
    this.lag -= made;
    this.time += dt + made;
    this.racer.input = input;

    const { chart } = this.track;
    const bend = chart.holds[this.nextHold];
    const bending = bend !== undefined && this.beat >= bend.from;
    this.holding = bending && input.steer * bend.side > DRIFT_STEER;
    if (bending) {
      // Out of a bend in the middle of the road, with the wheel to be let go first.
      this.lane = 0;
      this.pressed = Math.abs(input.steer) > RELEASE ? (input.steer > 0 ? 1 : -1) : 0;
      this.repeatIn = Infinity;
    } else if (!this.result) this.changeLane(dt, input.steer);

    const before = this.lateral;
    const target = this.lane * this.track.laneWidth;
    this.drift += (MAGNET ** 2 * (target - this.lateral) - 2 * MAGNET * this.drift) * dt;
    this.lateral += this.drift * dt;

    if (bending) this.judgeHold(dt);
    this.judgeGate();
    if (!this.dropped && this.beat >= chart.drop) {
      this.dropped = true;
      this.bus?.emit('bonusDrop', {});
    }
    this.showtimeLeft = Math.max(0, this.showtimeLeft - dt);
    this.placeCar(dt, (this.lateral - before) / dt);
    if (!this.result && this.beat >= chart.beats) this.finish();
  }

  private changeLane(dt: number, steer: number): void {
    const way = Math.abs(steer) >= PRESS ? (steer > 0 ? 1 : -1) : Math.abs(steer) > RELEASE ? this.pressed : 0;
    this.repeatIn -= dt;
    if (way === 0 || (way === this.pressed && this.repeatIn > 0)) {
      this.pressed = way;
      return;
    }
    this.repeatIn = way === this.pressed ? REPEAT.next : REPEAT.first;
    this.pressed = way;
    const edge = (this.track.chart.lanes - 1) / 2;
    this.lane = clamp(this.lane + way, -edge, edge);
  }

  /** The best the car does within the window counts, so arriving late or leaving early costs no more than it should. */
  private judgeGate(): void {
    const { chart, laneWidth } = this.track;
    const gate = chart.gates[this.nextGate];
    if (!gate) return;
    const off = this.time - gate.beat * chart.secondsPerBeat;
    if (off < -WINDOW.good) return;
    const inside = Math.abs(this.lateral - gate.lane * laneWidth) <= IN_LANE * laneWidth;
    if (inside) this.near = Math.min(this.near ?? Infinity, Math.abs(off));
    if (off < 0) return;
    // From here on it only gets worse.
    const settled = this.near !== null && this.near <= off;
    if (!settled && off <= WINDOW.good) return;
    const how: Judgement = !settled ? 'miss' : this.near! <= WINDOW.perfect ? 'perfect' : 'good';
    this.near = null;
    this.gates[this.nextGate++] = how;
    this.count(how, 1, 1);
    this.bus?.emit('bonusGate', { result: how, lane: gate.lane, combo: this.score.combo });
  }

  private judgeHold(dt: number): void {
    const { holds, secondsPerBeat } = this.track.chart;
    const { from, to } = holds[this.nextHold];
    const [start, end] = [from * secondsPerBeat + HOLD_GRACE.start, to * secondsPerBeat - HOLD_GRACE.end];
    if (this.holding && this.time >= start && this.time < end) this.held += dt;
    if (this.beat < to) return;
    const share = this.held / (end - start);
    const how: Judgement = share >= HELD.perfect ? 'perfect' : share >= HELD.good ? 'good' : 'miss';
    this.holds[this.nextHold++] = how;
    this.held = 0;
    this.holding = false;
    this.count(how, (to - from) * HOLD_WEIGHT, HOLD_COMBO);
    this.bus?.emit('bonusHold', { result: how, combo: this.score.combo });
  }

  private count(how: Judgement, weight: number, hits: number): void {
    const { score } = this;
    score[how]++;
    this.got += WORTH[how] * weight;
    this.judged += weight;
    score.accuracy = this.got / this.judged;
    if (how === 'miss') {
      if (score.combo > 0) this.bus?.emit('bonusComboLost', { combo: score.combo });
      score.combo = score.charge = 0;
      this.power = Math.max(0, this.power - MISS_COST);
    } else {
      score.combo += hits;
      score.bestCombo = Math.max(score.bestCombo, score.combo);
      this.power = Math.min(LAYERS * HITS_PER_LAYER, this.power + hits);
      if (this.showtimeLeft === 0) score.charge = Math.min(1, score.charge + hits / FULL_COMBO);
      if (score.charge === 1) {
        score.charge = 0;
        this.showtimeLeft = SHOWTIME_BEATS * this.track.chart.secondsPerBeat;
        this.bus?.emit('bonusShowtime', {});
      }
    }
    this.layers = Math.floor(this.power / HITS_PER_LAYER);
  }

  private finish(): void {
    this.showtimeLeft = 0;
    this.lane = 0;
    this.result = rewardFor(this.id, gradeOf(this.score.accuracy), this.retake);
  }

  /** Puts the car where the song says it is, going `sideways` m/s across the road. */
  private placeCar(dt: number, sideways: number): void {
    const { car } = this.racer;
    const { chart, sAt } = this.track;
    const pace = BEAT_LENGTH / chart.secondsPerBeat;
    const over = Math.max(0, this.time - chart.beats * chart.secondsPerBeat);
    const rolled = pace * ROLL_OUT * (1 - Math.exp(-over / ROLL_OUT));
    car.s = car.progress = sAt(Math.min(this.beat, chart.beats)) + rolled;
    car.speed = pace * Math.exp(-over / ROLL_OUT);
    car.lateral = this.lateral;
    const c = this.track.sampleAt(car.s);
    car.x = c.pos.x + c.right.x * car.lateral;
    car.y = surfaceY(c, car.lateral);
    car.z = c.pos.z + c.right.z * car.lateral;
    const going = Math.atan2(c.tangent.x, c.tangent.z) - Math.atan2(sideways, Math.max(pace / 2, car.speed));
    const side = this.holding ? chart.holds[this.nextHold].side : 0;
    const ease = 1 - Math.exp(-7 * dt);
    car.driftAngle += (side * DRIFT_ANGLE - car.driftAngle) * ease;
    car.heading = going - car.driftAngle;
    car.vx = Math.sin(going) * car.speed;
    car.vz = Math.cos(going) * car.speed;
    car.steer += (clamp(sideways / 12, -1, 1) + side * 0.6 - car.steer) * ease;
    car.drifting = this.holding;
    car.driftSide = side;
    car.driftTime = this.holding ? car.driftTime + dt : 0;
    car.showtime = this.showtimeLeft;
    car.glam = this.score.charge;
  }
}
