import type { RivalTuning } from '../ai/tuning';
import type { BonusResult } from '../bonus/types';
import type { VariantId } from '../track/types';
import type { RaceResult } from './race';
import type { Racer } from './racers';
import { type Band, type DriverDef, firstOf } from './roster';
import type { TrickLevel } from './tricks/types';

export type TourDifficulty = 'openingAct' | 'headliner' | 'legend';

/** One race of a tour. */
export interface StopDef {
  venue: string;
  variant: VariantId;
  /** Instead of the track's own. */
  laps?: number;
  /** Instead of the track's own, by id in `audio/songs`. */
  song?: string;
  /** Who races, by id and in order of preference: the player, and the first eight of these who are somebody else. */
  field: readonly string[];
  tricks: TrickLevel;
  /** Id of the bonus stage that comes after it. */
  bonus?: string;
}

export interface LegDef {
  name: string;
  rivals: RivalTuning;
  stops: readonly StopDef[];
}

export interface TourDef {
  id: string;
  name: string;
  legs: readonly LegDef[];
  /** On top of the leg's. */
  difficulties: Readonly<Record<TourDifficulty, RivalTuning>>;
  /** Metres further up the road that everybody means to be of a player in one of these cars, by `CarSpec.id`: twelve races add up what the tracks leave between them. */
  lead: Readonly<Record<string, number>>;
  /** Seconds more on the clock at the start and at every checkpoint: by difficulty, and by the player's car (`CarSpec.id`), if it is one that is hard on a beginner. */
  clock: { difficulty: Readonly<Record<TourDifficulty, number>>; car: Readonly<Record<string, number>> };
  /** Times a stop can be driven again in the whole tour. */
  encores: number;
}

/** How a stop went. What it is worth is worked out from this. */
export interface StopResult {
  /** The player's. */
  outcome: RaceResult['outcome'];
  /** Ids, winner first, as classified when the player's race ended. */
  order: readonly string[];
  /** Who gets the point for the fastest lap, if anybody. */
  fastest: string | null;
}

/** A tour under way or just over, as it is saved: plain data, replaced and never changed. */
export interface TourState {
  /** `TourDef.id`. */
  tour: string;
  driver: string;
  difficulty: TourDifficulty;
  /** For whatever happens by chance in its races. */
  seed: number;
  /** Left. */
  encores: number;
  /** Of the stops done, in order. */
  results: readonly StopResult[];
  /** Of the bonus stages done, in order. */
  bonuses: readonly BonusResult[];
  /** Ended early: the last of the `results` ran out of time with no encores left. */
  cut: boolean;
  /**
   * What comes next has been begun, and got somewhere: past the first checkpoint, or the first gate of a bonus stage. From then on it
   * cannot be begun again for nothing, by leaving it any more than by starting over.
   */
  underway?: boolean;
}

export type NextUp = { kind: 'stop'; index: number; stop: StopDef } | { kind: 'bonus'; stage: string };

export interface DriverStanding {
  id: string;
  band: Band;
  points: number;
  /** 1-based, with nobody level: whoever has more of the better places is ahead, then whoever is first in the roster. */
  position: number;
}

export interface BandStanding {
  band: Band;
  points: number;
  position: number;
}

/** How a tour ended for the player. */
export interface TourOutcome {
  place: number;
  bandPlace: number;
  /** As in `TourState`. */
  cut: boolean;
}

/** Everything there is to show about a tour. Another object after every change. */
export interface TourView {
  def: TourDef;
  state: TourState;
  standings: readonly DriverStanding[];
  bands: readonly BandStanding[];
  /** Null once it is over. */
  next: NextUp | null;
  /** Id of the driver to beat at the next stop; null before the first, and when there is none to come. */
  rival: string | null;
  /** Null until it is over. */
  outcome: TourOutcome | null;
}

/** By finishing position. */
export const POINTS: readonly number[] = [12, 9, 7, 5, 4, 3, 2, 1, 0];
export const FASTEST_LAP_POINT = 1;

export const stopsOf = (def: TourDef): StopDef[] => def.legs.flatMap((leg) => leg.stops);

/** Everything that is added to a rival in this leg, from 0, for this player. */
export const tuningsFor = ({ difficulties, legs, lead }: TourDef, difficulty: TourDifficulty, leg: number, { spec }: Pick<DriverDef, 'spec'>): RivalTuning[] => [
  difficulties[difficulty],
  legs[leg].rivals,
  { pace: 0, aggression: 0, station: lead[spec.id] ?? 0, tail: 0 },
];

/** Seconds more than usual at every checkpoint for this driver. */
export const clockFor = ({ clock }: TourDef, difficulty: TourDifficulty, { spec }: Pick<DriverDef, 'spec'>): number => clock.difficulty[difficulty] + (clock.car[spec.id] ?? 0);

/** Index of the leg that a stop is in. */
export function legOf(def: TourDef, stop: number): number {
  let before = 0;
  return def.legs.findIndex((leg) => stop < (before += leg.stops.length));
}

export const startTour = (def: TourDef, driver: string, difficulty: TourDifficulty, seed = 0): TourState => ({
  tour: def.id,
  driver,
  difficulty,
  seed,
  encores: def.encores,
  results: [],
  bonuses: [],
  cut: false,
  underway: false,
});

/** Put the next stop behind the player. Out of time without an encore left is the end of the tour. */
export const recordStop = (state: TourState, result: StopResult): TourState => ({
  ...state,
  results: [...state.results, result],
  cut: result.outcome === 'timeUp' && state.encores === 0,
  underway: false,
});

export const recordBonus = (state: TourState, result: BonusResult): TourState => ({
  ...state,
  encores: state.encores + result.encores,
  bonuses: [...state.bonuses, result],
  underway: false,
});

/** Pay for another go at the next stop. Without one left there is nothing to pay with. */
export const useEncore = (state: TourState): TourState => ({ ...state, encores: Math.max(0, state.encores - 1), underway: false });

/** What comes next has got somewhere. */
export const getGoing = (state: TourState): TourState => ({ ...state, underway: true });

/**
 * Somebody is back who left. If that was in the middle of a race it is an encore to drive it again, as it would have been to start it
 * over; with none left it is free, so that a page that crashes never ends a tour. A bonus stage stays `underway`: see `createBonus`.
 */
export function comeBack(def: TourDef, state: TourState): { state: TourState; paid: boolean } {
  if (!state.underway || nextUp(def, state)?.kind !== 'stop') return { state, paid: false };
  return { state: useEncore(state), paid: state.encores > 0 };
}

/** The last stop never happened. For an encore after running out of time in it. */
export const takeBack = (state: TourState): TourState => ({ ...state, results: state.results.slice(0, -1) });

/** What comes next, or null when the tour is over. */
export function nextUp(def: TourDef, { results, bonuses, cut }: TourState): NextUp | null {
  if (cut) return null;
  const stops = stopsOf(def);
  const due = stops.slice(0, results.length).flatMap((s) => s.bonus ?? [])[bonuses.length];
  if (due !== undefined) return { kind: 'bonus', stage: due };
  const index = results.length;
  return index < stops.length ? { kind: 'stop', index, stop: stops[index] } : null;
}

export const isOver = (def: TourDef, state: TourState): boolean => nextUp(def, state) === null;

/** What is recorded of a race. Somebody who ran out of time has no claim to the fastest lap. */
export function stopResult({ outcome, standings: order }: Pick<RaceResult, 'outcome' | 'standings'>, racers: readonly Pick<Racer, 'id' | 'isPlayer' | 'bestLap'>[]): StopResult {
  const laps = racers.filter((r) => r.bestLap !== null && !(r.isPlayer && outcome === 'timeUp'));
  const best = Math.min(...laps.map((r) => r.bestLap!));
  return { outcome, order: order.map((s) => s.id), fastest: laps.find((r) => r.bestLap === best)?.id ?? null };
}

/** What a stop was worth to this driver. */
export function pointsAt({ outcome, order, fastest }: StopResult, id: string, player: string): number {
  if (!order.includes(id) || (id === player && outcome === 'timeUp')) return 0;
  return (POINTS[order.indexOf(id)] ?? 0) + (fastest === id ? FASTEST_LAP_POINT : 0);
}

/** Everybody who has raced or is about to, best first. */
export function standings(def: TourDef, state: TourState, roster: readonly DriverDef[]): DriverStanding[] {
  const { driver, results, bonuses } = state;
  const next = nextUp(def, state);
  const coming = next?.kind === 'stop' ? rivalsAt(next.stop, driver, roster).map((d) => d.id) : [];
  const entered = new Set([driver, ...results.flatMap((r) => r.order), ...coming]);
  const table = roster
    .filter((d) => entered.has(d.id))
    .map(({ id, band }) => {
      const extra = id === driver ? bonuses.reduce((sum, b) => sum + b.points, 0) : 0;
      const places = results.filter((r) => r.order.includes(id) && (id !== driver || r.outcome === 'finish')).map((r) => r.order.indexOf(id));
      return { id, band, points: results.reduce((sum, r) => sum + pointsAt(r, id, driver), extra), places };
    });
  /** Positive if b has more of the best place in which they differ. */
  const countback = (a: number[], b: number[]) => {
    for (let place = 0; place < roster.length; place++) {
      const more = b.filter((p) => p === place).length - a.filter((p) => p === place).length;
      if (more !== 0) return more;
    }
    return 0;
  };
  return table
    .sort((a, b) => b.points - a.points || countback(a.places, b.places))
    .map(({ id, band, points }, i) => ({ id, band, points, position: i + 1 }));
}

/** The members' points together. On equal points the band of the better placed driver is ahead. */
export function bandStandings(drivers: readonly DriverStanding[]): BandStanding[] {
  const bands = [...new Set(drivers.map((d) => d.band))];
  return bands
    .map((band) => ({ band, points: drivers.reduce((sum, d) => sum + (d.band === band ? d.points : 0), 0) }))
    .sort((a, b) => b.points - a.points)
    .map((b, i) => ({ ...b, position: i + 1 }));
}

/** Who lines up against the player at a stop, in grid order. */
export function rivalsAt(stop: StopDef, player: string, roster: readonly DriverDef[]): DriverDef[] {
  return firstOf(player, stop.field.flatMap((id) => roster.find((d) => d.id === id) ?? []));
}

/** Whoever is nearest the player on points among those at the next stop; of two as near, the one ahead. */
export function rivalOf(def: TourDef, state: TourState, roster: readonly DriverDef[]): string | null {
  const next = nextUp(def, state);
  if (next?.kind !== 'stop' || next.index === 0) return null;
  const there = rivalsAt(next.stop, state.driver, roster).map((d) => d.id);
  const table = standings(def, state, roster);
  const me = table.find((d) => d.id === state.driver);
  if (!me) return null;
  const distance = (d: DriverStanding) => [Math.abs(d.points - me.points), Math.abs(d.position - me.position), d.position];
  const near = table.filter((d) => there.includes(d.id)).sort((a, b) => distance(a).map((v, i) => v - distance(b)[i]).find((v) => v !== 0) ?? 0);
  return near[0]?.id ?? null;
}

/** For the tricks of the next race: another one for every go at every stop of every tour. */
export const raceSeed = ({ seed, results, encores }: TourState): number => seed * 1009 + results.length * 31 + encores;

export function viewTour(def: TourDef, state: TourState, roster: readonly DriverDef[]): TourView {
  const drivers = standings(def, state, roster);
  const bands = bandStandings(drivers);
  const next = nextUp(def, state);
  const me = drivers.find((d) => d.id === state.driver)!;
  const outcome = next ? null : { place: me.position, bandPlace: bands.find((b) => b.band === me.band)!.position, cut: state.cut };
  return { def, state, standings: drivers, bands, next, rival: rivalOf(def, state, roster), outcome };
}
