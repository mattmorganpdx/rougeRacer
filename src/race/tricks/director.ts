import { awardGlam, settleCar } from '../../car/physics';
import type { EventBus } from '../../core/events';
import type { Track } from '../../track/types';
import type { Racer } from '../racers';
import { gadgetOf } from './gadget';
import type { TrickId } from './index';
import { gapAlong, isIn } from './road';
import { type Gadget, type Hazard, MIN_WARNING, type TrickClock, type TrickContext, type TrickDef, type TrickLevel, type TrickOutcome, type TrickSpot } from './types';

/** How many in a race, and the least and the most seconds from the start of one to the start of the next. */
const BUDGET: Record<TrickLevel, { count: number; every: readonly [number, number] }> = {
  0: { count: 0, every: [Infinity, Infinity] },
  1: { count: 3, every: [28, 45] },
  2: { count: 5, every: [20, 34] },
  3: { count: 8, every: [13, 24] },
};
/** Seconds of racing before anybody tries anything. */
const TRUCE = 15;
/** Seconds between looks for an opening, once one is due, and between looks at whether the player's own would do anything. */
const LOOK = 0.5;
const GLANCE = 0.1;
/** Seconds the player's own takes to charge, the first time too: a trick, and the answer to one. */
const CHARGE = { trick: 22, answer: 50 };
/** How likely a rival who has an answer is to think of it, and the seconds they take to, and then to have another. */
const ANSWERS = { chance: 0.3, after: [0.5, 1.4], again: 50 } as const;
/** What there is to be had for dodging one. */
const DODGE_GLAM = 0.15;

export interface TrickOptions {
  /** By id. */
  tricks: Readonly<Record<string, TrickDef>>;
  track: Track;
  /** Player first. */
  racers: readonly Racer[];
  level: TrickLevel;
  /** This is the last race of a tour. */
  finale?: boolean;
  /** All the luck there is in it. */
  seed: number;
  /** Told of every `trick` and `trickResult`, and of what they do to the player's car. */
  bus: EventBus;
  /** Without one there are no tricks with it. */
  clock?: TrickClock;
}

type Plan = TrickSpot & { target: string | null };

interface Live {
  def: TrickDef;
  hazard: Hazard;
  /** Whoever it is for the good of, and `immune` unless that is somebody else than who does it. */
  self: Racer;
  immune: boolean;
  /** Seconds that each car in it has been there, by id, and those it has got to. */
  inside: Map<string, number>;
  seen: Set<string>;
  /** Ids of those it has taken a hologram for. */
  fooled: Set<string>;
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
  /** Of the race's own, and all together. */
  private started = 0;
  private count = 0;
  private due: number;
  private state: number;
  /** The last kind to be tried, for a change, and those there can only be one of. */
  private last: string | null = null;
  private spent = new Set<string>();
  /** Answers on their way. */
  private answers: { kind: string; self: Racer; at: number }[] = [];
  /** When each rival can think of another, by id. */
  private answerAgain = new Map<string, number>();
  /** The player's own. */
  private own: { kind: string; def: TrickDef; charge: number; plan: Plan | null; looked: number } | null = null;

  constructor(private options: TrickOptions) {
    const { racers, tricks, level } = options;
    this.state = Math.imul(options.seed + 1, 0x9e3779b1) >>> 0;
    this.due = TRUCE + this.between(0, BUDGET[level].every[0] / 2);
    const kind = level > 0 ? gadgetOf(racers[0].driver, tricks) : null;
    if (kind !== null) this.own = { kind, def: tricks[kind], charge: 0, plan: null, looked: 0 };
  }

  /** What the player has on the button, if anything. */
  get gadget(): Gadget | null {
    const { own } = this;
    return own && { id: own.kind as TrickId, charge: own.charge, ready: own.plan !== null };
  }

  /** Call on every step of the race, after the cars have moved. `pressed` on the one the player's button goes down. */
  update(dt: number, pressed = false): void {
    this.time += dt;
    for (const trick of [...this.live]) this.step(trick, dt);
    if (this.started < BUDGET[this.options.level].count && this.time >= this.due) this.look();
    for (const answer of this.answers.filter((a) => a.at <= this.time)) this.answer(answer);
    if (this.own) this.recharge(this.own, dt, pressed);
  }

  /** Call when the race is over: whatever is still going on ends. */
  clear(): void {
    for (const { hazard } of this.live) this.announce(hazard, 'end');
    this.live = [];
    this.answers = [];
    if (this.own) this.own.plan = null;
    this.hazards = [];
    if (this.options.clock) this.options.clock.fine = 0;
  }

  private context(self: Readonly<Racer>): TrickContext {
    const { racers, track } = this.options;
    return { self, racers, track, hazards: this.hazards };
  }

  private look(): void {
    const { tricks, level, finale, clock } = this.options;
    const openings = Object.entries(tricks)
      .filter(([kind, def]) => !def.answers && def.level <= level && (!def.finale || finale) && !this.spent.has(kind) && (!def.judge || clock))
      .flatMap(([kind, def]) => {
        const plans = this.culprits(def).flatMap((self) => {
          const plan = def.trigger(this.context(self));
          return plan ? [{ kind, def, self, plan }] : [];
        });
        return plans.length > 0 ? [plans] : [];
      });
    if (openings.length === 0) {
      this.due = this.time + LOOK;
      return;
    }
    const others = openings.filter(([{ kind }]) => kind !== this.last);
    const { kind, def, self, plan } = this.oneOf(this.oneOf(others.length > 0 ? others : openings));
    this.last = kind;
    if (def.finale) this.spent.add(kind);
    this.started++;
    this.due = this.time + this.between(...BUDGET[level].every);
    this.start(kind, def, self, plan);
  }

  /** Those who might do this one of their own accord, or whoever in the band has the most to gain from having it done. */
  private culprits({ owner }: TrickDef): Racer[] {
    const rivals = this.options.racers.filter((r) => !r.isPlayer && !r.finished);
    if ('driver' in owner) return rivals.filter((r) => r.id === owner.driver);
    if ('band' in owner) return rivals.filter((r) => r.driver.band === owner.band);
    return rivals.filter((r) => r.driver.band === owner.for).sort((a, b) => a.position - b.position).slice(0, 1);
  }

  private start(kind: string, def: TrickDef, self: Racer, { s, lateral, target }: Plan): void {
    const { owner, size, advice = 'avoid' } = def;
    const by = 'office' in owner ? owner.office : self.id;
    const hazard: Hazard = { id: `${kind} ${this.count++}`, kind: kind as TrickId, by, target, phase: def.answers ? 'active' : 'warn', time: 0, s, lateral, ...size, advice, decoyed: false };
    this.live.push({ def, hazard, self, immune: !('office' in owner), inside: new Map(), seen: new Set(), fooled: new Set(), coming: false, settled: target === null });
    this.list();
    this.announce(hazard, hazard.phase);
    if (def.answers) this.decoy(self, hazard, def);
    else this.consider(target);
  }

  /** Whether a rival who is the target of something thinks of an answer to it. */
  private consider(target: string | null): void {
    const { racers, tricks } = this.options;
    const self = racers.find((r) => r.id === target);
    if (!self || self.isPlayer || this.time < (this.answerAgain.get(self.id) ?? 0)) return;
    const kind = gadgetOf(self.driver, tricks);
    if (kind === null || !tricks[kind].answers || this.between(0, 1) >= ANSWERS.chance) return;
    this.answers.push({ kind, self, at: this.time + this.between(...ANSWERS.after) });
  }

  private answer(answer: { kind: string; self: Racer }): void {
    this.answers = this.answers.filter((a) => a !== answer);
    const { kind, self } = answer;
    const def = this.options.tricks[kind];
    const plan = def.trigger(this.context(self));
    if (!plan) return;
    this.answerAgain.set(self.id, this.time + ANSWERS.again);
    this.start(kind, def, self, plan);
  }

  private recharge(own: NonNullable<typeof this.own>, dt: number, pressed: boolean): void {
    const { player } = this;
    own.charge = Math.min(1, own.charge + dt / (own.def.answers ? CHARGE.answer : CHARGE.trick));
    if (own.charge < 1 || player.finished) return;
    if (pressed || this.time - own.looked >= GLANCE) {
      own.looked = this.time;
      own.plan = own.def.trigger(this.context(player));
    }
    if (!pressed || !own.plan) return;
    this.start(own.kind, own.def, player, own.plan);
    Object.assign(own, { charge: 0, plan: null });
  }

  private get player(): Racer {
    return this.options.racers[0];
  }

  /** Everything aimed at them goes for what this `answer` has put up instead, and whoever did it may have something coming. */
  private decoy(self: Racer, answer: Hazard, { returned }: TrickDef): void {
    for (const trick of this.live) {
      if (trick.hazard.target !== self.id || trick.hazard.advice !== 'avoid') continue;
      trick.hazard.decoyed = true;
      this.miss(trick, self);
      const culprit = trick.self;
      if (!returned || !trick.immune || culprit.finished) continue;
      returned(culprit.car);
      settleCar(culprit.car, culprit.spec, this.options.track);
      this.result(answer, culprit.id, 'hit');
    }
  }

  /** It goes for a hologram of this one, for good. No Glam for that: it is SYNTHIA's work. */
  private miss(trick: Live, { id }: Racer): void {
    if (trick.fooled.has(id)) return;
    trick.fooled.add(id);
    if (!trick.seen.has(id) && !(trick.settled && id === trick.hazard.target)) this.result(trick.hazard, id, 'dodged');
    if (id === trick.hazard.target) trick.settled = true;
  }

  private step(trick: Live, dt: number): void {
    const { hazard, def, self } = trick;
    const spot = def.move?.(hazard, this.context(self), dt);
    if (spot) Object.assign(hazard, { s: spot.s, lateral: spot.lateral });
    hazard.time += dt;
    if (hazard.phase === 'warn') {
      if (hazard.time < Math.max(MIN_WARNING, def.warn)) return;
      Object.assign(hazard, { phase: 'active', time: 0 });
      this.announce(hazard, 'active');
      return;
    }
    if (def.judge) return this.judge(trick, hazard.time <= dt, dt);

    if (def.effect) for (const racer of this.options.racers) this.touch(trick, racer, dt);
    const over = hazard.time >= def.duration;
    if (!trick.settled) this.watch(trick, over);
    if (over) this.end(trick);
  }

  /** What it does to this car, if that is in it. */
  private touch(trick: Live, racer: Racer, dt: number): void {
    const { def, hazard, self, seen } = trick;
    const { track, bus } = this.options;
    const take = hazard.advice === 'take';
    const { id, car, spec, isPlayer } = racer;
    if ((racer === self && trick.immune && !take) || trick.fooled.has(id)) return;
    if (!isIn(car, spec, hazard, track.length)) {
      trick.inside.delete(id);
      return;
    }
    if (!take && this.live.some((t) => t.def.answers && t.self === racer)) return this.miss(trick, racer);
    const inside = (trick.inside.get(id) ?? 0) + dt;
    trick.inside.set(id, inside);
    if (inside < (def.grace ?? 0)) return;
    const first = !seen.has(id);
    seen.add(id);
    const harmless = def.effect!(car, spec, { dt, first, track, bus: isPlayer ? bus : undefined }) === false;
    settleCar(car, spec, track);
    if (!first || racer === self) return;
    if (id === hazard.target) trick.settled = true;
    if (take || harmless) this.dodge(hazard, racer);
    else this.result(hazard, id, 'hit');
  }

  /** The target has dodged it once they are past it, or it has ended with them near it. If it was there to be used, they have missed it. */
  private watch(trick: Live, over: boolean): void {
    const { hazard } = trick;
    const target = this.targetOf(hazard);
    if (!target) return;
    // Until the whole of the car is past it can still be hit.
    const coming = gapAlong(target.car.s, hazard.s, this.options.track.length) > -hazard.halfLength - target.spec.halfLength;
    if (over || (trick.coming && !coming)) {
      trick.settled = true;
      if (hazard.advice === 'take') this.result(hazard, target.id, 'hit');
      else this.dodge(hazard, target);
    }
    trick.coming = coming;
  }

  private judge(trick: Live, first: boolean, dt: number): void {
    const { hazard, def, settled } = trick;
    const clock = this.options.clock!;
    const target = this.targetOf(hazard);
    const over = settled || !target || hazard.time >= def.duration;
    const outcome = over ? 'dodged' : def.judge!(target, clock, { first, dt });
    if (outcome === null) return;
    clock.fine = 0;
    if (!settled && target) {
      trick.settled = true;
      if (outcome === 'hit') this.result(hazard, target.id, 'hit');
      else this.dodge(hazard, target);
    }
    this.end(trick);
  }

  private targetOf({ target }: Hazard): Racer | undefined {
    return this.options.racers.find((r) => r.id === target);
  }

  private end(trick: Live): void {
    this.live = this.live.filter((t) => t !== trick);
    this.list();
    this.announce(trick.hazard, 'end');
  }

  private list(): void {
    this.hazards = this.live.map((t) => t.hazard);
  }

  private announce({ kind, by, target, s }: Hazard, phase: 'warn' | 'active' | 'end'): void {
    this.options.bus.emit('trick', { id: kind, by, target, phase, at: s });
  }

  private dodge(hazard: Hazard, { id, car, isPlayer }: Racer): void {
    awardGlam(car, DODGE_GLAM, isPlayer ? this.options.bus : undefined);
    this.result(hazard, id, 'dodged');
  }

  private result({ kind, by }: Hazard, who: string, result: TrickOutcome): void {
    this.options.bus.emit('trickResult', { id: kind, by, who, result });
  }

  private oneOf<T>(choices: readonly T[]): T {
    return choices[Math.floor(this.between(0, choices.length))];
  }

  private between(from: number, to: number): number {
    this.state = (Math.imul(this.state, 1664525) + 1013904223) >>> 0;
    return from + (this.state / 2 ** 32) * (to - from);
  }
}
