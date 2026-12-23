import type { Band, CarColors, CarModel } from '../car-models';
import { cross, dot, GeoBuilder, scaleHex, sub, UP, type V3 } from '../geometry';
import { PAL } from '../palette';

/** The wheel every car's is scaled from, metres. */
export const WHEEL = { radius: 0.35, width: 0.32 };

export const GLASS = 0x2a1f66;
const GLINT = 0x7fd8ff;
const HEADLIGHT = 0xfffbd0;

export const SIDES = [-1, 1] as const;

/** The same colour, more saturated: turns the Comet's pink into its hot pink trim. */
export function deepen(hex: number): number {
  const ch = (shift: number) => {
    const c = (hex >> shift) & 255;
    return Math.max(0, Math.round(c - (255 - c) / 6));
  };
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

/**
 * A livery's colours, dealt out to the parts of a car. The bands wear them differently, so the pattern of light and
 * dark gives the band away before the mark can be read: Lumigrams have the second colour on whatever stands proud of
 * the body (wing, lip, flares), Misfires on the roof and sills. A third goes where the other band has its second. Zingers
 * are one colour from the left and another from the right.
 */
export interface Paint {
  body: number;
  accent: number;
  /** A deeper shade of the body, for small parts. */
  trim: number;
  /** Below the beltline. */
  lower: number;
  /** The right-hand flank, above and below the beltline, if it is not like the left. */
  offside?: number;
  /** Everything of the hull that faces up, if it is not simply the body colour. */
  deck?: number;
  roof: number;
  /** Wings, lips and flares. */
  wing: number;
  /** The livery's third colour, if it has one, for a model to put on something of its own. */
  third?: number;
  /** Goes with stripes in the second colour. */
  pinstripe: number;
}

export function paintFor({ body, accent, third }: CarColors, band: Band): Paint {
  const misfire = band === 'misfires';
  const zinger = band === 'zingers';
  const trim = deepen(body);
  return {
    body,
    accent,
    trim,
    lower: misfire ? accent : zinger ? body : (third ?? scaleHex(trim, 0.78)),
    offside: zinger ? (third ?? accent) : undefined,
    roof: misfire ? accent : body,
    wing: misfire ? (third ?? body) : accent,
    third,
    pinstripe: third ?? PAL.yellow,
  };
}

/** A body cross-section: half-width and height at sill, beltline and deck. */
export type Section = readonly [z: number, sillW: number, sillY: number, beltW: number, beltY: number, deckW: number, deckY: number];

const ring = ([z, sw, sy, bw, by, dw, dy]: Section): V3[] => [
  [sw, sy, z], [bw, by, z], [dw, dy, z], [-dw, dy, z], [-bw, by, z], [-sw, sy, z],
];
const RING_FACES: readonly V3[] = [[1, -0.3, 0], [1, 0.6, 0], UP, [-1, 0.6, 0], [-1, -0.3, 0]];

/** Everything below the windows, lofted through its cross-sections from nose to tail. End colours are below and above the beltline. */
export function hull(g: GeoBuilder, sections: readonly Section[], { body, lower, offside, deck }: Paint, nose: [number, number], tail: [number, number]): void {
  const colors = [lower, body, deck ?? body, offside ?? body, offside ?? lower];
  for (let i = 0; i < sections.length - 1; i++) {
    const [a, b] = [ring(sections[i]), ring(sections[i + 1])];
    for (let k = 0; k < 5; k++) g.quad(a[k], a[k + 1], b[k + 1], b[k], colors[k], RING_FACES[k]);
  }
  const cap = ([a, b, c, d, e, f]: V3[], [low, high]: [number, number], face: V3) => {
    g.quad(a, b, e, f, low, face);
    g.quad(b, c, d, e, high, face);
  };
  cap(ring(sections[0]), nose, [0, 0, 1]);
  cap(ring(sections[sections.length - 1]), tail, [0, 0, -1]);
}

/** A stripe along both flanks, between two heights measured from the beltline. */
export function flankStripe(g: GeoBuilder, sections: readonly Section[], from: number, to: number, color: number): void {
  for (let i = 0; i < sections.length - 1; i++) {
    for (const s of SIDES) {
      const p = ([z, , , w, y]: Section, dy: number): V3 => [s * (w + 0.012), y + dy, z];
      const [a, b] = [sections[i], sections[i + 1]];
      g.quad(p(a, from), p(a, to), p(b, to), p(b, from), color, [s, 0, 0]);
    }
  }
}

/** A cross-section of the cabin: half-width and height at its foot and at the roof. */
export type Frame = readonly [z: number, footW: number, footY: number, roofW: number, roofY: number];

/** The cabin, front to back. `panes` has the side and top colours of each stretch between two frames. */
export function cabin(g: GeoBuilder, frames: readonly Frame[], panes: readonly (readonly [side: number, top: number])[]): void {
  panes.forEach(([side, top], i) => {
    const [z0, fw0, fy0, rw0, ry0] = frames[i];
    const [z1, fw1, fy1, rw1, ry1] = frames[i + 1];
    for (const s of SIDES) {
      g.quad([s * fw0, fy0, z0], [s * rw0, ry0, z0], [s * rw1, ry1, z1], [s * fw1, fy1, z1], side, [s, 0.4, 0]);
    }
    g.quad([rw0, ry0, z0], [-rw0, ry0, z0], [-rw1, ry1, z1], [rw1, ry1, z1], top, UP);
  });
}

/** The sky in the windscreen, which runs from the first frame of a cabin to the second. */
export function glint(g: GeoBuilder, foot: Frame, head: Frame): void {
  const [z0, , , w, y0] = foot;
  const [z1, , , , y1] = head;
  const up = Math.hypot(z1 - z0, y1 - y0);
  const [ny, nz] = [((z0 - z1) / up) * 0.012, ((y1 - y0) / up) * 0.012];
  const p = (x: number, t: number): V3 => [x * w, y0 + (y1 - y0) * t + ny, z0 + (z1 - z0) * t + nz];
  g.quad(p(0.64, 0.3), p(0.36, 0.3), p(0.03, 0.78), p(0.29, 0.78), GLINT, [0, 1, 1], true);
}

/** A ribbon lying along the car, over points given as height at z, from front to back. */
export function ribbon(g: GeoBuilder, points: readonly (readonly [z: number, y: number])[], from: number, to: number, color: number): void {
  for (let i = 0; i < points.length - 1; i++) {
    const p = (x: number, [z, y]: readonly [number, number]): V3 => [x, y + 0.014, z];
    g.quad(p(from, points[i]), p(to, points[i]), p(to, points[i + 1]), p(from, points[i + 1]), color, UP);
  }
}

/** The dark opening round each wheel. `reach` is how far out it stands, front and rear. */
export function arches(g: GeoBuilder, hubs: readonly V3[], radius: number, reach: readonly [number, number], color: number = PAL.ink): void {
  for (const [x, , z] of hubs) {
    const s = Math.sign(x);
    g.tube([s * (Math.abs(x) - 0.05), radius * 0.85, z], [s * reach[z > 0 ? 0 : 1], radius * 0.85, z], radius, radius, 8, color);
  }
}

/** A pair of boxes, mirrored across the car. `base` is the left-hand one's. */
export function pair(g: GeoBuilder, [x, y, z]: V3, size: V3, color: number, unlit = false): void {
  for (const s of SIDES) g.box([s * x, y, z], size, color, { unlit });
}

function triFacing(g: GeoBuilder, a: V3, b: V3, c: V3, color: number, face: V3): void {
  if (dot(cross(sub(b, a), sub(c, a)), face) < 0) g.tri(a, c, b, color);
  else g.tri(a, b, c, color);
}

/**
 * A plate standing along the car: a convex outline of [z, y] points between two distances from the middle. `lean` moves it
 * outwards by that much for each metre up from the first point.
 */
export function plate(g: GeoBuilder, outline: readonly (readonly [z: number, y: number])[], inner: number, outer: number, color: number, lean = 0): void {
  const n = outline.length;
  const [cz, cy] = [0, 1].map((k) => outline.reduce((sum, p) => sum + p[k], 0) / n);
  const at = (x: number, [z, y]: readonly [number, number]): V3 => [x + lean * (y - outline[0][1]), y, z];
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % n];
    g.quad(at(inner, a), at(inner, b), at(outer, b), at(outer, a), color, [0, (a[1] + b[1]) / 2 - cy, (a[0] + b[0]) / 2 - cz]);
    if (i < 2) return;
    const [p, q] = [outline[i - 1], a];
    triFacing(g, at(outer, outline[0]), at(outer, p), at(outer, q), color, [1, 0, 0]);
    triFacing(g, at(inner, outline[0]), at(inner, p), at(inner, q), color, [-1, 0, 0]);
  });
}

/** Round lamps, facing forward. */
export function roundLamps(g: GeoBuilder, xs: readonly number[], y: number, z: number, radius: number): void {
  for (const x of xs) {
    for (const s of SIDES) {
      g.tube([s * x, y, z - 0.12], [s * x, y, z], radius * 1.25, radius * 1.25, 8, PAL.ink);
      g.tube([s * x, y, z - 0.1], [s * x, y, z + 0.03], radius, radius, 8, HEADLIGHT, true);
    }
  }
}

/** Oblong lamps, facing forward. */
export const boxLamps = (g: GeoBuilder, base: V3, size: V3): void => pair(g, base, size, HEADLIGHT, true);

/** The two-tone stripe across the tail, and a plate. */
export function tailStripe(g: GeoBuilder, y: number, z: number, halfWidth: number, { accent, pinstripe }: Paint): void {
  g.box([0, y, z], [halfWidth * 2, 0.05, 0.03], accent, { unlit: true });
  g.box([0, y - 0.05, z], [halfWidth * 1.96, 0.05, 0.03], pinstripe, { unlit: true });
  g.box([0, y + 0.05, z - 0.01], [0.4, 0.12, 0.03], PAL.white, { unlit: true });
}

const contrast = (a: number, b: number) => [16, 8, 0].reduce((sum, shift) => sum + Math.abs(((a >> shift) & 255) - ((b >> shift) & 255)), 0);

/** The Zingers' mark, a disc in two halves that have slipped: hands its triangles to `draw`, anticlockwise, with which half they are of. */
function halves(place: (points: readonly (readonly [number, number])[]) => V3[], draw: (a: V3, b: V3, c: V3, side: 0 | 1) => void): void {
  for (const side of [0, 1] as const) {
    const s = side ? 1 : -1;
    const rim = place(Array.from({ length: 7 }, (_, i) => [s * 0.06 + s * 0.86 * Math.sin((i / 6) * Math.PI), s * (0.18 + 0.86 * Math.cos((i / 6) * Math.PI))] as const));
    for (let i = 1; i < 6; i++) draw(rim[0], rim[i + 1], rim[i], side);
  }
}

/** The band's mark lying on the bonnet, over the slope from [z, y] at its front to [z, y] at its back. In the second colour on paint it would be lost against. */
export function bonnetMark(g: GeoBuilder, band: Band, { body, accent }: Paint, front: readonly [number, number], back: readonly [number, number], size: number): void {
  const [dz, dy] = [front[0] - back[0], front[1] - back[1]];
  const long = Math.hypot(dz, dy);
  const middle = (front[0] + back[0]) / 2;
  const at = (u: number, v: number): V3 => [u * size, (front[1] + back[1]) / 2 + 0.02 + (v * size * dy) / long, middle + (v * size * dz) / long];
  const usual = band === 'lumigrams' ? PAL.yellow : PAL.white;
  const color = contrast(usual, body) < 120 ? accent : usual;
  if (band === 'zingers') {
    halves((points) => points.map(([u, v]) => at(u, v)), (a, b, c, side) => g.tri(a, c, b, side ? color : accent));
    return;
  }
  if (band === 'misfires') {
    g.tri(at(0.48, 1.19), at(0.24, -0.19), at(-0.71, -0.19), color);
    g.tri(at(-0.48, -1.19), at(-0.24, 0.19), at(0.71, 0.19), color);
  } else {
    g.star(at(0, 0), [1, 0, 0], [0, -dy / long, -dz / long], size, 0.045, color, false);
  }
}

/** Where a car's rear lamps go. The band decides what kind they are. */
export interface TailLights {
  /** Middle of the lamps, and just clear of the bodywork. */
  y: number;
  z: number;
  /** Outer edge of the lamps, metres from the middle of the car. */
  halfWidth: number;
  height: number;
  /** Middle of the band's mark, if not between the lamps. */
  markY?: number;
  markSize?: number;
  /** Misfires' slashes: distance from one to the next. */
  pitch?: number;
}

/** Rear lamps, white for tinting. Lumigrams have one bar right across, Misfires three slashes at each corner, Zingers two round ones. */
export function rearLamps(g: GeoBuilder, band: Band, { y, z, halfWidth, height, pitch = 0.17 }: TailLights): void {
  if (band === 'lumigrams') {
    g.box([0, y - height / 2, z + 0.02], [halfWidth * 2, height, 0.04], 0xffffff);
    return;
  }
  if (band === 'zingers') {
    const r = Math.min(0.13, Math.max(0.08, height / 2));
    for (const s of SIDES) for (const x of [halfWidth - r, halfWidth - r * 3.3]) g.tube([s * x, y, z + 0.06], [s * x, y, z], r, r, 8, 0xffffff);
    return;
  }
  const [lean, wide] = [pitch * 0.53, pitch * 0.65];
  for (const s of SIDES) {
    for (let i = 0; i < 3; i++) {
      const x = s * (halfWidth - lean - wide - i * pitch);
      const [low, high] = [y - height / 2, y + height / 2];
      g.quad([x, low, z], [x + s * wide, low, z], [x + s * (wide + lean), high, z], [x + s * lean, high, z], 0xffffff, [0, 0, -1]);
    }
  }
}

/** The band's mark on the tail, lit up so that it shows with the sun on the far side. */
export function tailMark(g: GeoBuilder, band: Band, { y, z, markY = y, markSize = 0.25 }: TailLights): void {
  if (band === 'lumigrams') {
    g.star([0, markY, z - 0.02], [1, 0, 0], UP, markSize, 0.04, PAL.yellow);
    return;
  }
  const p = (x: number, y: number): V3 => [-x * markSize, markY + y * markSize, z - 0.02];
  if (band === 'zingers') {
    halves((points) => points.map(([x, y]) => p(x, y)), (a, b, c, side) => g.tri(a, b, c, side ? PAL.white : PAL.orange));
    return;
  }
  g.tri(p(0.56, 1.08), p(-0.96, -0.24), p(0.32, -0.24), PAL.white);
  g.tri(p(-0.56, -1.08), p(0.96, 0.24), p(-0.32, 0.24), PAL.white);
}

/** Middle of each lamp cluster, for the brake flares. */
export const lampSpots = ({ y, z, halfWidth }: TailLights): readonly V3[] => SIDES.map((s): V3 => [s * (halfWidth - 0.26), y, z - 0.02]);

/** Wheel centres, front pair first. */
export const hubs = (radius: number, front: { x: number; z: number }, rear: { x: number; z: number }): readonly V3[] =>
  [front, rear].flatMap(({ x, z }) => SIDES.map((s): V3 => [s * x, radius, z]));

/** What a car file says about its car. */
export interface Design extends Pick<CarModel, 'hubs' | 'wheelRadius' | 'wheelWidth' | 'halfLength' | 'halfWidth'> {
  tail: TailLights;
  build(g: GeoBuilder, paint: Paint, band: Band): void;
}

export function modelOf({ tail, build, ...size }: Design): CarModel {
  const built = (draw: (g: GeoBuilder) => void) => {
    const g = new GeoBuilder();
    draw(g);
    return g.build();
  };
  return {
    ...size,
    shell: (colors, band) => built((g) => build(g, paintFor(colors, band), band)),
    lamps: (band) => built((g) => rearLamps(g, band, tail)),
    mark: (band) => built((g) => tailMark(g, band, tail)),
    lampSpots: lampSpots(tail),
  };
}

/** For every car; other sizes are scaled from it. */
export function wheelGeometry() {
  const { radius, width } = WHEEL;
  const g = new GeoBuilder();
  g.tube([-width / 2, 0, 0], [width / 2, 0, 0], radius, radius, 10, 0x1c1230);
  for (const s of SIDES) {
    g.tube([s * 0.15, 0, 0], [s * 0.17, 0, 0], radius * 0.72, radius * 0.72, 10, PAL.violet);
    g.star([s * 0.175, 0, 0], [0, 0, 1], UP, radius * 0.66, 0.02, PAL.yellow, false);
  }
  return g.build();
}
