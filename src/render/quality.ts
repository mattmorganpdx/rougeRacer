import type { QualityOption } from '../core/options';

export type QualityLevel = Exclude<QualityOption, 'auto'>;

/** What there is to see at each level. What the race goes by is the same at all of them: the road, the cars, their shadows, the lamps, the gates and the tricks. */
export interface Detail {
  /** Lines of the picture, before it is blown up. */
  lines: number;
  /** Share of the fans in the stands. */
  crowd: number;
  /** Whether to draw what only fills the place out (`SectorBuilder.extra`). */
  extras: boolean;
  /** Share of the smoke and the stars. */
  particles: number;
  /** Whether light flies past at speed, and how many stars come at the player in Showtime. */
  streaks: boolean;
  stars: number;
}

/** From the most to the least. */
export const LEVELS = ['high', 'medium', 'low'] as const satisfies readonly QualityLevel[];

export const DETAIL: Readonly<Record<QualityLevel, Detail>> = {
  high: { lines: 270, crowd: 1, extras: true, particles: 1, streaks: true, stars: 12 },
  medium: { lines: 270, crowd: 0.5, extras: false, particles: 0.6, streaks: true, stars: 8 },
  low: { lines: 180, crowd: 0.2, extras: false, particles: 0.35, streaks: false, stars: 3 },
};

/** Milliseconds from one frame to the next, on average, from which it is too slow: under 48 a second. */
const SLOW = 21;
/** Seconds that are averaged, and how many such stretches in a row have to be slow. Fewer can be bad luck. */
const STRETCH = 1.5;
const IN_A_ROW = 3;
/** Seconds after a change that do not count. */
const SETTLE = 1;
/** One frame longer than this, and something else was going on: another tab, or the machine asleep. Two in a row, and it is just that slow. */
const GAP = 250;
/** What it has to get better by to have been worth it. */
const WORTH = 0.08;

/**
 * Finds the level that a machine can keep up with, from how long its frames take. Only ever goes down, with one exception: if not even the
 * lowest level is any faster, then it is not the drawing that is slow (a screen of 30 Hz, a browser saving power), so the best
 * picture comes back for good.
 */
export class AutoQuality {
  level: QualityLevel = LEVELS[0];
  /** Nothing more to find out. */
  private settled = false;
  private time = 0;
  private frames = 0;
  private slow = 0;
  private wait = SETTLE;
  /** Average of the slow stretches that led away from the first level. */
  private before = 0;
  private away = false;

  /** The time since the last frame, while the game is moving and nothing is being put up. Returns whether `level` has changed. */
  frame(ms: number): boolean {
    if (this.settled) return false;
    const first = !this.away;
    this.away = ms > GAP;
    if (this.away && first) return false;
    if (this.wait > 0) {
      this.wait -= ms / 1000;
      return false;
    }
    this.time += ms;
    this.frames++;
    if (this.time < STRETCH * 1000) return false;
    const mean = this.time / this.frames;
    this.time = this.frames = 0;
    const last = this.level === LEVELS[LEVELS.length - 1];
    if (last) return this.judge(mean);
    this.slow = mean > SLOW ? this.slow + 1 : 0;
    if (this.slow < IN_A_ROW) return false;
    this.before ||= mean;
    return this.go(LEVELS[LEVELS.indexOf(this.level) + 1]);
  }

  /** Whether it was any use to come down here. */
  private judge(mean: number): boolean {
    this.settled = true;
    return mean > this.before * (1 - WORTH) && this.go(LEVELS[0]);
  }

  private go(level: QualityLevel): boolean {
    this.level = level;
    this.slow = 0;
    this.wait = SETTLE;
    return true;
  }
}
