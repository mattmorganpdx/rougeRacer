import { settleCar } from '../../car/physics';
import type { EventBus } from '../../core/events';
import type { Track } from '../../track/types';
import type { Racer } from '../racers';
import type { TrickId } from './index';
import { gapAlong, isIn } from './road';
import { type Hazard, MIN_WARNING, type TrickDef, type TrickLevel } from './types';

/** How many in a race, and the least and the most seconds from the start of one to the start of the next. */
const BUDGET: Record<TrickLevel, { count: number; every: readonly [number, number] }> = {
  0: { count: 0, every: [Infinity, Infinity] },
  1: { count: 3, every: [28, 45] },
  2: { count: 5, every: [20, 34] },
  3: { count: 8, every: [13, 24] },
};
/** Seconds of racing before anybody tries anything. */
const TRUCE = 15;
/** Seconds between looks for an opening, once one is due. */
const LOOK = 0.5;

export interface TrickOptions {
  /** By id. */
  tricks: Readonly<Record<string, TrickDef>>;
  track: Track;
  /** Player first. */
  racers: readonly Racer[];
  level: TrickLevel;
  /** All the luck there is in it. */
  seed: number;
  /** Told of every `trick` and `trickResult`. */
  bus: EventBus;
}

interface Live {
  def: TrickDef;
  hazard: Hazard;
  culprit: Racer;
  /** Ids of those it has caught. */
  hit: Set<string>;
  /** The target was still coming to it on the last step. */
  coming: boolean;
  /** Whether the target is through with it, one way or the other. */
  settled: boolean;
}

/** Runs the dirty tricks of one race: who does what to whom, and what comes of it. The same race with the same seed has the same tricks. */
export class TrickDirector {
  /** Another array whenever one comes or goes; those in it change from step to step. */
  hazards: readonly Readonly<Hazard>[] = [];
  private live: Live[] = [];
  private time = 0;
  private started = 0;
  private due: number;
  private state: number;

  constructor(private options: TrickOptions) {
    this.state = Math.imul(options.seed + 1, 0x9e3779b1) >>> 0;
    this.due = TRUCE + this.between(0, BUDGET[options.level].every[0] / 2);
  }

  /** Call on every step of the race, after the cars have moved. */
  update(dt: number): void {
    this.time += dt;
    for (const trick of [...this.live]) this.step(trick, dt);
    if (this.started < BUDGET[this.options.level].count && this.time >= this.due) this.look();
  }

  /** Call when the race is over: whatever is still going on ends. */
  clear(): void {
    for (const { hazard } of this.live) this.announce(hazard, 'end');
    this.live = [];
    this.hazards = [];
  }

  private look(): void {
    const { tricks, racers, track, level } = this.options;
    const openings = Object.entries(tricks)
      .filter(([, def]) => def.level <= level)
      .flatMap(([kind, def]) => racers.filter((r) => !r.isPlayer && !r.finished && owns(def, r)).map((culprit) => ({ kind, def, culprit })))
      .flatMap((o) => {
        const plan = o.def.trigger({ self: o.culprit, racers, track });
        return plan ? { ...o, plan } : [];
      });
    if (openings.length === 0) {
      this.due = this.time + LOOK;
      return;
    }
    const { kind, def, culprit, plan } = openings[Math.floor(this.between(0, openings.length))];
    const hazard: Hazard = { id: `${kind} ${this.started}`, kind: kind as TrickId, by: culprit.id, target: plan.target, phase: 'warn', time: 0, s: plan.s, lateral: plan.lateral, ...def.size };
    this.live.push({ def, hazard, culprit, hit: new Set(), coming: false, settled: plan.target === null });
    this.list();
    this.started++;
    this.due = this.time + this.between(...BUDGET[level].every);
    this.announce(hazard, 'warn');
  }

  private step(trick: Live, dt: number): void {
    const { track, racers } = this.options;
    const { def, hazard, culprit, hit } = trick;
    const spot = def.move?.(hazard, { self: culprit, racers, track });
    if (spot) Object.assign(hazard, { s: spot.s, lateral: spot.lateral });
    hazard.time += dt;
    if (hazard.phase === 'warn') {
      if (hazard.time < Math.max(MIN_WARNING, def.warn)) return;
      Object.assign(hazard, { phase: 'active', time: 0 });
      this.announce(hazard, 'active');
      return;
    }

    for (const racer of racers) {
      if (racer === culprit || !isIn(racer.car, racer.spec, hazard, track.length)) continue;
      const first = !hit.has(racer.id);
      hit.add(racer.id);
      def.effect(racer.car, racer.spec, { dt, first });
      settleCar(racer.car, racer.spec, track);
      if (first) this.result(hazard, racer.id, 'hit');
      if (racer.id === hazard.target) trick.settled = true;
    }
    const over = hazard.time >= def.duration;
    if (!trick.settled) this.watch(trick, over);
    if (!over) return;
    this.live = this.live.filter((t) => t !== trick);
    this.list();
    this.announce(hazard, 'end');
  }

  /** The target has dodged it once they are past it, or it has ended with them near it. */
  private watch(trick: Live, over: boolean): void {
    const { hazard } = trick;
    const target = this.options.racers.find((r) => r.id === hazard.target);
    if (!target) return;
    // Until the whole of the car is past it can still be hit.
    const coming = gapAlong(target.car.s, hazard.s, this.options.track.length) > -hazard.halfLength - target.spec.halfLength;
    if (over || (trick.coming && !coming)) {
      trick.settled = true;
      this.result(hazard, target.id, 'dodged');
    }
    trick.coming = coming;
  }

  private list(): void {
    this.hazards = this.live.map((t) => t.hazard);
  }

  private announce({ kind, by, target, s }: Hazard, phase: 'warn' | 'active' | 'end'): void {
    this.options.bus.emit('trick', { id: kind, by, target, phase, at: s });
  }

  private result({ kind, by }: Hazard, who: string, result: 'hit' | 'dodged'): void {
    this.options.bus.emit('trickResult', { id: kind, by, who, result });
  }

  private between(from: number, to: number): number {
    this.state = (Math.imul(this.state, 1664525) + 1013904223) >>> 0;
    return from + (this.state / 2 ** 32) * (to - from);
  }
}

const owns = ({ owner }: TrickDef, { id, driver }: Racer): boolean => ('band' in owner ? owner.band === driver.band : owner.driver === id);
