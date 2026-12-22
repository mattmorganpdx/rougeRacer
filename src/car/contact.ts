import type { Track } from '../track/types';
import { settleCar } from './physics';
import type { CarSpec, CarState } from './types';

/** Metres from centre to bumper. */
export const CAR_HALF_LENGTH = 2.1;
/** Fraction of the closing speed that is bounced back. */
const RESTITUTION = 0.2;
/** One car has to bring this many times as much of the closing speed as the other to have run into it. */
const BLAME = 2;

export interface ContactBody {
  readonly car: CarState;
  readonly spec: CarSpec;
}

export interface Contact {
  /** Indices into the bodies, `a` < `b`. */
  a: number;
  b: number;
  /** Closing speed along the contact normal, m/s. 0 when touching but not closing. */
  speed: number;
  /** Index of the one that ran into the other: from behind, or by moving across. Null when it was both or neither. */
  by: number | null;
}

interface Touch {
  /** Unit normal from a to b. */
  nx: number;
  nz: number;
  depth: number;
}

/**
 * Push overlapping cars apart and trade the speed they met with, heavier cars giving way less. Headings are never
 * touched, so contact costs speed but not control. Every pair is judged on the state before any is resolved, so the
 * order of the bodies does not matter. Overlap left by a wall or a pile-up is worked off over the next steps.
 */
export function resolveContacts(bodies: readonly ContactBody[], track: Track): Contact[] {
  const contacts: Contact[] = [];
  const moves = new Map<number, { x: number; z: number; vx: number; vz: number }>();
  const shove = (i: number, nx: number, nz: number, push: number, kick: number) => {
    const m = moves.get(i) ?? { x: 0, z: 0, vx: 0, vz: 0 };
    moves.set(i, { x: m.x + nx * push, z: m.z + nz * push, vx: m.vx + nx * kick, vz: m.vz + nz * kick });
  };

  for (let a = 0; a < bodies.length; a++) {
    for (let b = a + 1; b < bodies.length; b++) {
      const [p, q] = [bodies[a], bodies[b]];
      const touch = overlap(p, q);
      if (!touch) continue;
      const { nx, nz, depth } = touch;
      const speed = Math.max(0, (p.car.vx - q.car.vx) * nx + (p.car.vz - q.car.vz) * nz);
      /** The share of the shove that lands on a. */
      const share = q.spec.mass / (p.spec.mass + q.spec.mass);
      const kick = speed * (1 + RESTITUTION);
      shove(a, -nx, -nz, depth * share, kick * share);
      shove(b, nx, nz, depth * (1 - share), kick * (1 - share));
      const fault = blame(p, q, touch, track);
      contacts.push({ a, b, speed, by: fault === 0 ? null : fault > 0 ? a : b });
    }
  }

  for (const [i, m] of moves) {
    const { car, spec } = bodies[i];
    car.x += m.x;
    car.z += m.z;
    car.vx += m.vx;
    car.vz += m.vz;
    settleCar(car, spec, track);
  }
  return contacts;
}

/** 1 if p ran into q, -1 if q ran into p, 0 if neither did more than the other. */
function blame(p: ContactBody, q: ContactBody, { nx, nz }: Touch, track: Track): number {
  const { tangent, right } = track.sampleAt(p.car.s);
  const [along, across] = [nx * tangent.x + nz * tangent.z, nx * right.x + nz * right.z];
  const forwards = ({ car }: ContactBody) => car.vx * tangent.x + car.vz * tangent.z;
  const sideways = ({ car }: ContactBody) => car.vx * right.x + car.vz * right.z;
  // Closing along the road is down to the car behind, however slow the one in front.
  const caughtUp = Math.max(0, (forwards(p) - forwards(q)) * along);
  const mine = Math.max(0, sideways(p) * across) + (along > 0 ? caughtUp : 0);
  const theirs = Math.max(0, -sideways(q) * across) + (along > 0 ? 0 : caughtUp);
  if (mine > theirs * BLAME) return 1;
  return theirs > mine * BLAME ? -1 : 0;
}

/** Cars are capsules: a line down the middle, `halfWidth` thick, with round ends that slide off each other. */
function overlap(p: ContactBody, q: ContactBody): Touch | null {
  const reach = p.spec.halfWidth + q.spec.halfWidth;
  const dx = q.car.x - p.car.x;
  const dz = q.car.z - p.car.z;
  const centres = Math.hypot(dx, dz);
  if (centres >= 2 * CAR_HALF_LENGTH) return null;

  const [a, b] = [spine(p), spine(q)];
  const gaps = [
    ...a.map((end) => gapTo(end, b)),
    ...b.map((end) => gapTo(end, a)).map(({ x, z, d }) => ({ x: -x, z: -z, d })),
  ];
  const gap = gaps.reduce((best, g) => (g.d < best.d ? g : best));
  if (gap.d < 1e-6 || crosses(a, b)) {
    // No gap to measure, so part them centre from centre, or sideways if they are in the very same place.
    const [nx, nz] = centres > 1e-6 ? [dx / centres, dz / centres] : [Math.cos(p.car.heading), -Math.sin(p.car.heading)];
    return { nx, nz, depth: reach };
  }
  return gap.d < reach ? { nx: gap.x / gap.d, nz: gap.z / gap.d, depth: reach - gap.d } : null;
}

type Point = { x: number; z: number };
type Segment = [Point, Point];

function spine({ car, spec }: ContactBody): Segment {
  const half = CAR_HALF_LENGTH - spec.halfWidth;
  const x = Math.sin(car.heading) * half;
  const z = Math.cos(car.heading) * half;
  return [
    { x: car.x - x, z: car.z - z },
    { x: car.x + x, z: car.z + z },
  ];
}

const side = ([p, q]: Segment, at: Point) => (q.x - p.x) * (at.z - p.z) - (q.z - p.z) * (at.x - p.x);

/** Whether two segments cross. Merely touching does not count. */
const crosses = (a: Segment, b: Segment) => side(a, b[0]) * side(a, b[1]) < 0 && side(b, a[0]) * side(b, a[1]) < 0;

/** Vector and distance from a point to the nearest point of a segment. */
function gapTo(from: Point, [p, q]: Segment): Point & { d: number } {
  const [ex, ez] = [q.x - p.x, q.z - p.z];
  const t = Math.min(1, Math.max(0, ((from.x - p.x) * ex + (from.z - p.z) * ez) / (ex * ex + ez * ez)));
  const x = p.x + ex * t - from.x;
  const z = p.z + ez * t - from.z;
  return { x, z, d: Math.hypot(x, z) };
}
