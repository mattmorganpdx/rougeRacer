import type { TrackNode } from './types';

/**
 * A corner of the polygon a circuit is sketched as. The road runs straight between waypoints and rounds
 * each one with a constant-radius arc. A waypoint without a radius must lie on a straight; use it to pin
 * elevation, width or banking there.
 */
export interface Waypoint {
  x: number;
  y: number;
  z: number;
  /** Centreline corner radius in metres. */
  r?: number;
  /** Held constant through the corner, blended along the straights. */
  width?: number;
  /** Radians, positive tilts the right edge down (use it on right-handers). Held like `width`. */
  bank?: number;
}

const NODE_SPACING = 6;
/** Elevation, width and banking changes are averaged over this many metres either side. */
const BLEND = 30;
const BLEND_STEPS = 12;
const STRAIGHT = 1e-3;

interface Piece {
  start: number;
  length: number;
  at(d: number): { x: number; z: number };
}

interface Key {
  s: number;
  v: number;
}

/** Turn a waypoint sketch into evenly spaced spline nodes. Node 0 is the first waypoint, which must be on a straight. */
export function nodesFromRoute(route: readonly Waypoint[], defaultWidth: number): TrackNode[] {
  const n = route.length;
  const corners = route.map((b, i) => {
    const a = route[(i - 1 + n) % n];
    const c = route[(i + 1) % n];
    const inLen = Math.hypot(b.x - a.x, b.z - a.z);
    const outLen = Math.hypot(c.x - b.x, c.z - b.z);
    const din = { x: (b.x - a.x) / inLen, z: (b.z - a.z) / inLen };
    const dout = { x: (c.x - b.x) / outLen, z: (c.z - b.z) / outLen };
    const turn = Math.atan2(din.z * dout.x - din.x * dout.z, din.x * dout.x + din.z * dout.z);
    const r = b.r ?? 0;
    if (Math.abs(turn) > STRAIGHT && r === 0) throw new Error(`Waypoint ${i} turns but has no radius`);
    return { b, din, dout, turn, r, outLen, trim: r * Math.tan(Math.abs(turn) / 2) };
  });
  if (corners[0].trim > 0) throw new Error('The first waypoint is the start line and must be on a straight');

  const pieces: Piece[] = [];
  const y: Key[] = [];
  const width: Key[] = [];
  const bank: Key[] = [];
  let s = 0;
  corners.forEach((c, i) => {
    const arc = c.r * Math.abs(c.turn);
    y.push({ s: s + arc / 2, v: c.b.y });
    for (const at of arc > 0 ? [s, s + arc] : [s]) {
      width.push({ s: at, v: c.b.width ?? defaultWidth });
      bank.push({ s: at, v: c.b.bank ?? 0 });
    }
    if (arc > 0) {
      const heading = Math.atan2(c.din.x, c.din.z);
      const side = Math.sign(c.turn);
      const sx = c.b.x - c.din.x * c.trim;
      const sz = c.b.z - c.din.z * c.trim;
      pieces.push({
        start: s,
        length: arc,
        at: (d) => {
          const h = heading + (side * d) / c.r;
          return {
            x: sx + side * c.r * (Math.cos(heading) - Math.cos(h)),
            z: sz + side * c.r * (Math.sin(h) - Math.sin(heading)),
          };
        },
      });
      s += arc;
    }
    const line = c.outLen - c.trim - corners[(i + 1) % n].trim;
    if (line < 0) throw new Error(`Corners at waypoints ${i} and ${(i + 1) % n} overlap by ${(-line).toFixed(1)} m`);
    pieces.push({
      start: s,
      length: line,
      at: (d) => ({ x: c.b.x + c.dout.x * (c.trim + d), z: c.b.z + c.dout.z * (c.trim + d) }),
    });
    s += line;
  });
  const length = s;

  const count = Math.round(length / NODE_SPACING);
  let p = 0;
  return Array.from({ length: count }, (_, i) => {
    const at = (i * length) / count;
    while (p < pieces.length - 1 && at >= pieces[p + 1].start) p++;
    return {
      ...pieces[p].at(at - pieces[p].start),
      y: blended(y, at, length),
      width: blended(width, at, length),
      bank: blended(bank, at, length),
    };
  });
}

/** Piecewise-linear closed profile, averaged over a window so that slopes ease in and out. */
function blended(keys: Key[], s: number, length: number): number {
  let sum = 0;
  for (let k = 0; k < BLEND_STEPS; k++) sum += profileAt(keys, s + BLEND * ((2 * k + 1) / BLEND_STEPS - 1), length);
  return sum / BLEND_STEPS;
}

function profileAt(keys: Key[], s: number, length: number): number {
  const u = ((s % length) + length) % length;
  let i = keys.length - 1;
  while (i >= 0 && keys[i].s > u) i--;
  const a = i >= 0 ? keys[i] : { s: keys[keys.length - 1].s - length, v: keys[keys.length - 1].v };
  const b = i + 1 < keys.length ? keys[i + 1] : { s: keys[0].s + length, v: keys[0].v };
  return b.s > a.s ? a.v + ((b.v - a.v) * (u - a.s)) / (b.s - a.s) : b.v;
}
