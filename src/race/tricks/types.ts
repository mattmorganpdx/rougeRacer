import type { CarSpec, CarState } from '../../car/types';
import type { Track } from '../../track/types';
import type { Racer } from '../racers';
import type { Band } from '../roster';
import type { TrickId } from './index';

/** How much of it there is in a race. 0 is none at all. */
export type TrickLevel = 0 | 1 | 2 | 3;

/** Nothing can touch anybody before `active`, which comes `MIN_WARNING` seconds after `warn` at the soonest. */
export type TrickPhase = 'warn' | 'active' | 'end';

/** The least warning there is of any trick, seconds. */
export const MIN_WARNING = 1.2;

/** A trick under way, as plain data: for the cars to run into, the AI to steer round and the renderer to draw. */
export interface Hazard {
  /** Unique in the race. */
  readonly id: string;
  readonly kind: TrickId;
  /** Racer id of the culprit, who is immune. */
  readonly by: string;
  /** Racer id of who it is meant for, if it is for anybody in particular. It gets whoever is in it. */
  readonly target: string | null;
  phase: Exclude<TrickPhase, 'end'>;
  /** Seconds in this phase. */
  time: number;
  /** Metres round the lap of its middle, in [0, length). */
  s: number;
  /** Metres right of the centreline of its middle. */
  lateral: number;
  /** Metres from its middle to its ends, along the road, and to its sides. */
  readonly halfLength: number;
  readonly halfWidth: number;
}

/** Where a trick is on the road. */
export type TrickSpot = Pick<Hazard, 's' | 'lateral'>;

/** What a trick gets to see. */
export interface TrickContext {
  /** The culprit. */
  self: Readonly<Racer>;
  /** The whole field, player first. */
  racers: readonly Readonly<Racer>[];
  track: Track;
}

export interface TrickDef {
  /** Who does it: everybody in a band, or one driver. The player never does one by themself. */
  owner: { band: Band } | { driver: string };
  /** From which level of tricks on. */
  level: Exclude<TrickLevel, 0>;
  /** Seconds from `warn` to `active`. Never less than `MIN_WARNING`, whatever it says here. */
  warn: number;
  /** Seconds from `active` to `end`. */
  duration: number;
  size: Pick<Hazard, 'halfLength' | 'halfWidth'>;
  /** Asked a couple of times a second while another trick is due: who `self` would do it to right now, and where, or null for not now. */
  trigger(ctx: TrickContext): (TrickSpot & { target: string | null }) | null;
  /** Where it is by now, asked every step, in both phases. Left out, it stays where it started. */
  move?(hazard: Readonly<Hazard>, ctx: TrickContext): TrickSpot;
  /** Called every step for each car that is in it while it is active, `first` on the first of them. May change how the car moves and which way it points. */
  effect(car: CarState, spec: CarSpec, step: { dt: number; first: boolean }): void;
}
