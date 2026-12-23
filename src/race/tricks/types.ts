import type { CarSpec, CarState } from '../../car/types';
import type { EventBus } from '../../core/events';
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
  /** Racer id of the culprit, who is immune. For a trick from the management, its `owner.office`. */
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
  /** For whoever comes up to it: keep out of it, get into it, or there is nothing on the road to do anything about. */
  readonly advice: 'avoid' | 'take' | 'none';
  /** It has fallen for a hologram of its target, who has nothing more to fear from it. */
  decoyed: boolean;
}

/** Where a trick is on the road. */
export type TrickSpot = Pick<Hazard, 's' | 'lateral'>;

/** What a trick gets to see. */
export interface TrickContext {
  /** The culprit. For a trick from the management, the best placed of the band it does it for. */
  self: Readonly<Racer>;
  /** The whole field, player first. */
  racers: readonly Readonly<Racer>[];
  track: Track;
  /** Those under way. */
  hazards: readonly Readonly<Hazard>[];
}

/** The part of the race clock that a trick can get at. */
export interface TrickClock {
  /** Seconds that the player's next checkpoint is going to award less, rounded up. Back to 0 once it has. */
  fine: number;
}

/** What came of a trick for somebody: it got them, or it did not. */
export type TrickOutcome = 'hit' | 'dodged';

/** The player's own trick, on a button. */
export interface Gadget {
  readonly id: TrickId;
  /** 0..1, how far it has recharged. */
  readonly charge: number;
  /** Charged, and there is somebody to do it to, or something to get out of. */
  readonly ready: boolean;
}

export interface TrickDef {
  /**
   * Who does it: everybody in a band, one driver, whose signature it then is, or somebody in an office, on behalf of a band.
   * The player only ever does one by pressing the button, and that is their signature or their band's answer.
   */
  owner: { band: Band } | { driver: string } | { office: string; for: Band };
  /** From which level of tricks on. The player's own is there at any level but 0. */
  level: Exclude<TrickLevel, 0>;
  /** Only in the last race of a tour, and only once. */
  finale?: true;
  /**
   * Not a trick but the answer to one: it makes a hologram of its owner for as long as it lasts, which draws whatever is aimed
   * at them. It harms nobody, so it needs no warning, and it comes on top of the tricks there are in a race.
   */
  answers?: true;
  /** With `answers`: what it does to whoever it has got the better of, which is news to them (`trickResult`). */
  returned?(car: CarState): void;
  /** Default `avoid`. With `take` it is no use to anybody outside it: getting in counts as the dodge. */
  advice?: Hazard['advice'];
  /** Seconds from `warn` to `active`. Never less than `MIN_WARNING`, whatever it says here. */
  warn: number;
  /** Seconds from `active` to `end`. */
  duration: number;
  size: Pick<Hazard, 'halfLength' | 'halfWidth'>;
  /** Seconds a car has to have been in it, without a break, before it does anything to them. Default none: for one that moves about, so that it can brush somebody who is getting out of its way. */
  grace?: number;
  /** Asked a couple of times a second while another trick is due: who `self` would do it to right now, and where, or null for not now. */
  trigger(ctx: TrickContext): (TrickSpot & { target: string | null }) | null;
  /** Where it is by now, asked every step, in both phases. Left out, it stays where it started. */
  move?(hazard: Readonly<Hazard>, ctx: TrickContext, dt: number): TrickSpot;
  /**
   * Called every step for each car that is in it while it is active, `first` on the first of them. May change how the car moves
   * and which way it points. `false` on the first says that it makes no difference to this car, which counts as a dodge.
   * With `take` it is for the culprit too. The bus is only there for the player, as in `stepCar`.
   */
  effect?(car: CarState, spec: CarSpec, step: { dt: number; first: boolean; track: Track; bus?: EventBus }): void | false;
  /**
   * For a trick that is not about being in a place, instead of `effect`: asked every step while it is active what has come of
   * it for its target, `first` on the first of them. It is over with the answer, or as a dodge when its time is up.
   */
  judge?(target: Readonly<Racer>, clock: TrickClock, step: { first: boolean; dt: number }): TrickOutcome | null;
}
