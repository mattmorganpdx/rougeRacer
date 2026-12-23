import type { BonusStage } from '../bonus';
import type { CarInput } from '../car/types';
import { seeded } from '../mc/seeded';

export interface BonusBotProfile {
  /** Seconds after the last gate until it goes for the next. */
  delay: number;
  /** 0..1, how often it does not go for a gate or a bend at all. */
  slips: number;
  /** Of a bend, how much it drifts through. */
  holds: number;
}

export const BONUS_BOTS = {
  perfect: { delay: 0, slips: 0, holds: 1 },
  keen: { delay: 0.12, slips: 0.06, holds: 0.95 },
  sloppy: { delay: 0.2, slips: 0.25, holds: 0.75 },
  idle: { delay: 0, slips: 1, holds: 0 },
} satisfies Record<string, BonusBotProfile>;

/** Steps of a tap on the wheel, and until the next can begin. A key held through a bend takes longer to come back from. */
const TAP = { down: 3, whole: 5, release: 6 };

/** Plays a bonus stage: which way to hold the wheel on each step. */
export class BonusBot {
  /** Where it has asked to be. */
  private lane = 0;
  private tap = 0;
  private releasing = 0;
  private way: -1 | 0 | 1 = 0;
  private gate = -1;
  private hold = -1;
  private goAt = 0;
  private slipping = false;
  private random: () => number;

  constructor(
    private profile: BonusBotProfile,
    seed = 1,
  ) {
    this.random = seeded(seed);
  }

  update(stage: BonusStage): -1 | 0 | 1 {
    const { chart } = stage.track;
    const bend = stage.holds.indexOf(null);
    const hold = chart.holds[bend];
    if (hold && stage.beat >= hold.from) {
      if (bend !== this.hold) [this.hold, this.slipping] = [bend, this.random() < this.profile.slips];
      this.lane = this.tap = 0;
      this.releasing = TAP.release;
      const through = (stage.beat - hold.from) / (hold.to - hold.from);
      return this.slipping || through > this.profile.holds ? 0 : hold.side;
    }
    if (this.releasing-- > 0) return 0;
    if (this.tap > 0) return TAP.whole - this.tap-- < TAP.down ? this.way : 0;
    const next = stage.gates.indexOf(null);
    if (next !== this.gate) [this.gate, this.slipping, this.goAt] = [next, this.random() < this.profile.slips, stage.time + this.profile.delay * (0.5 + this.random())];
    const gate = chart.gates[next];
    // Not across a bend, which ends in the middle whatever happens.
    if (!gate || this.slipping || stage.time < this.goAt || gate.lane === this.lane || (hold && gate.beat > hold.from)) return 0;
    this.way = gate.lane > this.lane ? 1 : -1;
    this.lane += this.way;
    this.tap = TAP.whole - 1;
    return this.way;
  }
}

export const steerOnly = (steer: number): CarInput => ({ throttle: 0, brake: 0, steer, showtime: false });

/** Plays a stage to its end, or for `steps` steps. */
export function playBonus(stage: BonusStage, bot: BonusBot, dt = 1 / 60, steps = 20_000): BonusStage {
  for (let i = 0; i < steps && !stage.result; i++) stage.update(dt, steerOnly(bot.update(stage)));
  return stage;
}
