import type { CarState } from '../car/types';
import type { Racer } from '../race/racers';
import { type CarColors, ROSTER } from '../race/roster';
import { type Hazard, type TrickDef, type TrickId, TRICKS } from '../race/tricks';
import { surfaceY } from '../track/query';
import type { Track } from '../track/types';
import type { CameraPose } from './chase-camera';

/**
 * URL switches for looking at the renderer without driving there, e.g. for `pnpm shot`. Dev server only:
 *   ?view=0.35          park the drawn car at that fraction of the lap
 *   ?fx=drift|showtime|brake|hit  fake that state on the drawn car
 *   ?rivals=pack|train|bumper|beside  with `view`: put the rivals ahead in a bunch, ahead at every distance up to 140 m,
 *                       or do as `pack` with the last of them on the player's bumper or at their side
 *   ?rivalfx=drift|showtime|brake|hit  the same states on every other rival; `hit` has the last of
 *                       them bumping the player
 *   ?lineup=rear|quarter|side|front  the whole field parked three by three in roster order, seen from there through a
 *                       long lens; with `view`, at that fraction of the lap
 *   ?paint=plain|tour|encore  everyone in the same grey, to judge the cars by shape alone, or in that livery
 *   ?trick=<id>&phase=warn|active  with `view`: that dirty trick going on in front of the player or being done to them, by
 *                       default active, with whoever does it where they would be
 * They only change what is drawn; the simulation never sees them.
 */
export interface DebugView {
  at: number | null;
  fx: string | null;
  rivals: string | null;
  rivalFx: string | null;
  lineup: string | null;
  paint: string | null;
  trick: string | null;
  phase: string | null;
}

/** Metres ahead of the player and right of the centreline. */
type Place = [ahead: number, lateral: number];

const PACK: Place[] = [[9, -3.4], [12, 2.6], [17, -0.6], [21, 4], [26, -3], [31, 1.4], [37, -1.4], [44, 3]];
const TRAIN: Place[] = [[10, -3.5], [18, 3], [28, -2], [40, 3.5], [55, -3.5], [75, 1], [100, -2], [140, 2]];

const FORMATIONS: Record<string, Place[]> = {
  pack: PACK,
  train: TRAIN,
  bumper: [...PACK.slice(0, 7), [-4.3, 0.3]],
  beside: [...PACK.slice(0, 7), [-1.5, 2.3]],
};

/** How far the cars of a line-up are turned from the way the camera looks, radians. */
const TURNS: Record<string, number> = { rear: 0, quarter: 2.5, side: Math.PI / 2, front: Math.PI };
/** Metres between the cars of a line-up, across and along the road. */
const SPREAD = { across: 4.6, along: 12 };

/** For each `?trick`, where the middle of it is and where the culprit is, during the warning and after it. */
const STAGED: Record<TrickId, Record<Hazard['phase'], { at: Place; culprit: Place }>> = {
  'cone-spill': { warn: { at: [13, 0], culprit: [17, 0] }, active: { at: [14, 0], culprit: [34, 1] } },
  slick: { warn: { at: [12, 0], culprit: [17, 0] }, active: { at: [14, 0], culprit: [36, 1] } },
  spotlight: { warn: { at: [0, 3.2], culprit: [-18, 0] }, active: { at: [0, 0], culprit: [-18, 0] } },
  loophole: { warn: { at: [62, 5.6], culprit: [9, 3] }, active: { at: [54, 5.6], culprit: [19, 5.4] } },
  feedback: { warn: { at: [-4, 0], culprit: [17, 0] }, active: { at: [2, 0], culprit: [23, 0] } },
  inquiry: { warn: { at: [0, 0], culprit: [-25, 0] }, active: { at: [0, 0], culprit: [-25, 0] } },
  'synthia-encore': { warn: { at: [0, 0], culprit: [0, 0] }, active: { at: [0, 0], culprit: [0, 0] } },
  bouquet: { warn: { at: [0, 0], culprit: [0, 0] }, active: { at: [0, 0], culprit: [0, 0] } },
};

const stagedTrick = ({ trick, phase }: DebugView) => (trick && trick in TRICKS ? { id: trick as TrickId, def: TRICKS[trick as TrickId] as TrickDef, phase: phase === 'warn' ? ('warn' as const) : ('active' as const) } : null);
/** Whoever is there to do it, or failing that the player. */
const culpritOf = ({ owner }: TrickDef): string => ('driver' in owner ? owner.driver : 'band' in owner && owner.band === 'misfires' ? 'razz' : '');

const PLAIN: CarColors = { body: 0xb0a8c8, accent: 0x8078a0 };
/** The whole roster by id in each `?paint`, kept because a new definition means a new model. */
const PAINTED = new Map(
  ['plain', 'tour', 'encore'].map((paint) => [
    paint,
    new Map(ROSTER.map((d) => [d.id, { ...d, colors: d.liveries.find((l) => l.id === paint)?.colors ?? PLAIN }])),
  ]),
);

export function readDebugView(search: string): DebugView | null {
  const q = new URLSearchParams(search);
  const view = q.get('view');
  const debug = { at: view === null ? null : Number(view) || 0, fx: q.get('fx'), rivals: q.get('rivals'), rivalFx: q.get('rivalfx'), lineup: q.get('lineup'), paint: q.get('paint'), trick: q.get('trick'), phase: q.get('phase') };
  return Object.values(debug).every((v) => v === null) ? null : debug;
}

/** The racers to draw: copies of the real ones with the requested positions and effects applied. */
export function applyDebugView(debug: DebugView, racers: readonly Readonly<Racer>[], track: Track): Readonly<Racer>[] {
  const painted = PAINTED.get(debug.paint ?? '');
  if (painted) racers = racers.map((racer) => ({ ...racer, driver: painted.get(racer.id) ?? racer.driver }));
  if (debug.lineup !== null) return lineUp(debug, racers, track);
  const formation = debug.at !== null && debug.rivals !== null ? (FORMATIONS[debug.rivals] ?? PACK) : null;
  return racers.map((racer, i) => {
    const car = { ...racer.car };
    const input = { ...racer.input };
    if (debug.at !== null && i === 0) park(car, track, debug.at * track.length, 0);
    const staged = stagedTrick(debug);
    const place = i > 0 && staged && racer.id === culpritOf(staged.def) ? STAGED[staged.id][staged.phase].culprit : i > 0 && formation?.[i - 1];
    if (place && debug.at !== null) park(car, track, debug.at * track.length + place[0], place[1]);
    const fx = i === 0 ? debug.fx : i % 2 ? debug.rivalFx : null;
    if (fx === 'drift') slide(car, i % 4 === 3 ? -0.55 : 0.55);
    if (fx === 'showtime') car.showtime = 2;
    if (fx === 'brake') input.brake = 1;
    return { ...racer, car, input };
  });
}

export function fakeHazard(debug: DebugView, player: Readonly<Racer>, track: Track, time: number): Hazard {
  const { id, def, phase } = stagedTrick(debug) ?? { id: 'cone-spill' as const, def: TRICKS['cone-spill'] as TrickDef, phase: 'active' as const };
  const [ahead, lateral] = STAGED[id][phase].at;
  return {
    id: 'debug', kind: id, by: culpritOf(def) || player.id, target: player.id, phase, time: phase === 'warn' ? 0.8 : 1 + (time % 0.5), s: track.sampleAt(player.car.s + ahead).s, lateral, ...def.size,
    advice: def.advice ?? 'avoid', decoyed: false,
  };
}

/** On the beach straight, unless told otherwise. */
const lineupAt = (debug: DebugView, track: Track) => (debug.at ?? 0.02) * track.length;

function lineUp(debug: DebugView, racers: readonly Readonly<Racer>[], track: Track): Readonly<Racer>[] {
  const order = ROSTER.filter((d) => racers.some((r) => r.id === d.id)).map((d) => d.id);
  return racers.map((racer) => {
    const car = { ...racer.car };
    const i = order.indexOf(racer.id);
    park(car, track, lineupAt(debug, track) + (2 - Math.floor(i / 3)) * SPREAD.along, ((i % 3) - 1) * SPREAD.across);
    car.heading += TURNS[debug.lineup!] ?? 0;
    car.speed = car.vx = car.vz = 0;
    return { ...racer, car };
  });
}

/** The camera for `?lineup`: about as far above the cars as the chase camera sees rivals from. */
export function lineupPose(debug: DebugView, track: Track): CameraPose {
  const from = track.sampleAt(lineupAt(debug, track) - 48);
  const to = track.sampleAt(lineupAt(debug, track) + SPREAD.along);
  return { x: from.pos.x, y: surfaceY(from, 0) + 13, z: from.pos.z, tx: to.pos.x, ty: to.pos.y + 0.6, tz: to.pos.z, fov: 9.5 };
}

function park(car: CarState, track: Track, s: number, lateral: number): void {
  const c = track.sampleAt(s);
  car.s = c.s;
  car.lateral = lateral;
  car.x = c.pos.x + c.right.x * lateral;
  car.y = c.pos.y;
  car.z = c.pos.z + c.right.z * lateral;
  car.heading = Math.atan2(c.tangent.x, c.tangent.z);
  car.speed = 45;
  car.vx = Math.sin(car.heading) * car.speed;
  car.vz = Math.cos(car.heading) * car.speed;
}

function slide(car: CarState, slip: number): void {
  car.drifting = true;
  car.driftAngle = slip;
  car.heading -= slip;
  car.steer = Math.sign(slip) * 0.6;
}
