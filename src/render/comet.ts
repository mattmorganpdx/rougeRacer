import * as THREE from 'three';
import type { Band, CarColors, CarModel } from './car-models';
import { GeoBuilder, scaleHex, UP, type V3 } from './geometry';
import { PAL } from './palette';

export const WHEEL_RADIUS = 0.35;
const FRONT_AXLE = 1.38;
const REAR_AXLE = -1.36;
/** Wheel centres in the car's frame, front pair first. */
const HUBS: readonly V3[] = [FRONT_AXLE, REAR_AXLE].flatMap((z) => [-1, 1].map((s): V3 => [s * (z > 0 ? 0.88 : 0.95), WHEEL_RADIUS, z]));
/** Centres of the two rear lamp clusters in the body's frame. */
const LAMPS: readonly V3[] = [[-0.62, 0.78, -2.14], [0.62, 0.78, -2.14]];

/** A body cross-section: half-width and height at sill, beltline and deck. */
type Section = [z: number, sillW: number, sillY: number, beltW: number, beltY: number, deckW: number, deckY: number];

const BODY: Section[] = [
  [2.28, 0.66, 0.26, 0.74, 0.34, 0.66, 0.4],
  [2.05, 0.82, 0.19, 0.9, 0.38, 0.78, 0.47],
  [1.2, 0.88, 0.18, 0.96, 0.5, 0.84, 0.64],
  [0.6, 0.88, 0.18, 0.95, 0.56, 0.84, 0.77],
  [-0.6, 0.88, 0.18, 0.95, 0.6, 0.86, 0.84],
  [-1.5, 0.88, 0.24, 0.98, 0.64, 0.92, 0.9],
  [-1.95, 0.84, 0.36, 0.98, 0.68, 0.92, 0.93],
  [-2.08, 0.8, 0.44, 0.95, 0.67, 0.89, 0.89],
];

const CABIN: [z: number, baseW: number, baseY: number, roofW: number, roofY: number][] = [
  [0.72, 0.76, 0.74, 0.7, 0.76],
  [-0.12, 0.82, 0.8, 0.58, 1.21],
  [-0.85, 0.84, 0.84, 0.57, 1.2],
  [-1.72, 0.8, 0.9, 0.7, 0.94],
];

/** The same colour, more saturated: turns the Comet's pink into its hot pink trim. */
export function deepen(hex: number): number {
  const ch = (shift: number) => {
    const c = (hex >> shift) & 255;
    return Math.max(0, Math.round(c - (255 - c) / 6));
  };
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

/**
 * The shared shell in a driver's two colours. The bands wear them differently, so the pattern of light and dark gives
 * the band away before the mark can be read: Lumigrams have the second colour on the wing, Misfires on the roof,
 * fastback and sills.
 */
function bodyGeometry({ body, accent }: CarColors, band: Band): THREE.BufferGeometry {
  const misfire = band === 'misfires';
  const trim = deepen(body);
  const top = misfire ? accent : body;
  const wing = misfire ? body : accent;
  const g = new GeoBuilder();
  const ring = ([z, sw, sy, bw, by, dw, dy]: Section): V3[] => [
    [sw, sy, z], [bw, by, z], [dw, dy, z], [-dw, dy, z], [-bw, by, z], [-sw, sy, z],
  ];
  const faces: V3[] = [[1, -0.3, 0], [1, 0.6, 0], UP, [-1, 0.6, 0], [-1, -0.3, 0]];
  const lower = misfire ? accent : scaleHex(trim, 0.78);
  const paint = [lower, body, body, body, lower];
  for (let i = 0; i < BODY.length - 1; i++) {
    const [a, b] = [ring(BODY[i]), ring(BODY[i + 1])];
    for (let k = 0; k < 5; k++) g.quad(a[k], a[k + 1], b[k + 1], b[k], paint[k], faces[k]);
    // Two-tone speed stripe along the beltline.
    for (const k of [1, 4]) {
      const out = k === 1 ? 0.012 : -0.012;
      const p = (q: V3, dy: number): V3 => [q[0] + out, q[1] + dy, q[2]];
      g.quad(p(a[k], -0.07), p(a[k], 0), p(b[k], 0), p(b[k], -0.07), accent, [out, 0, 0]);
      g.quad(p(a[k], -0.12), p(a[k], -0.07), p(b[k], -0.07), p(b[k], -0.12), PAL.yellow, [out, 0, 0]);
    }
  }
  const nose = ring(BODY[0]);
  g.quad(nose[0], nose[1], nose[4], nose[5], PAL.ink, [0, 0, 1]);
  g.quad(nose[1], nose[2], nose[3], nose[4], PAL.white, [0, 0, 1]);
  const tail = ring(BODY[BODY.length - 1]);
  g.quad(tail[0], tail[1], tail[4], tail[5], lower, [0, 0, -1]);
  g.quad(tail[1], tail[2], tail[3], tail[4], PAL.ink, [0, 0, -1]);

  // Cabin: dark glass with a painted roof panel and louvres down the fastback.
  const glass = 0x2a1f66;
  for (let i = 0; i < CABIN.length - 1; i++) {
    const [z0, bw0, by0, rw0, ry0] = CABIN[i];
    const [z1, bw1, by1, rw1, ry1] = CABIN[i + 1];
    for (const s of [-1, 1]) {
      g.quad([s * bw0, by0, z0], [s * rw0, ry0, z0], [s * rw1, ry1, z1], [s * bw1, by1, z1], i === 1 ? glass : top, [s, 0.4, 0]);
    }
    g.quad([rw0, ry0, z0], [-rw0, ry0, z0], [-rw1, ry1, z1], [rw1, ry1, z1], i === 1 ? top : glass, UP);
  }
  // Windscreen glint.
  g.quad([0.45, 0.93, 0.43], [0.25, 0.93, 0.43], [0.02, 1.13, 0.05], [0.2, 1.13, 0.05], 0x7fd8ff, [0, 1, 1], true);
  for (let i = 0; i < 4; i++) {
    const t = (i + 0.7) / 4.4;
    const z = -0.85 - t * 0.9;
    g.box([0, 1.2 - t * 0.27, z], [1.12 + t * 0.2, 0.05, 0.1], top);
  }

  // The band's mark on the bonnet, lying on the slope between the nose and the cowl.
  const slope: V3 = [0, 0.13 / 0.6 / Math.hypot(1, 0.13 / 0.6), -1 / Math.hypot(1, 0.13 / 0.6)];
  if (misfire) {
    const flat = (u: number, v: number): V3 => [u, 0.67 - v * 0.215, 1.2 + v];
    g.tri(flat(0.2, 0.5), flat(0.1, -0.08), flat(-0.3, -0.08), PAL.white);
    g.tri(flat(-0.2, -0.5), flat(-0.1, 0.08), flat(0.3, 0.08), PAL.white);
  } else {
    g.star([0, 0.655, 1.2], [1, 0, 0], slope, 0.42, 0.045, PAL.yellow, false);
  }

  // Pop-up headlights, always up.
  for (const s of [-1, 1]) {
    g.box([s * 0.55, 0.48, 1.62], [0.42, 0.3, 0.26], body);
    g.box([s * 0.55, 0.53, 1.75], [0.34, 0.2, 0.03], 0xfffbd0, { unlit: true });
    g.box([s * 0.97, 0.78, 0.38], [0.16, 0.13, 0.2], trim);
    g.tube([s * 0.4, 0.42, -1.9], [s * 0.4, 0.42, -2.2], 0.08, 0.08, 6, PAL.steel);
  }

  // Rear bumper with the same two-tone stripe, and a plate.
  g.box([0, 0.5, -2.1], [1.8, 0.05, 0.03], accent, { unlit: true });
  g.box([0, 0.45, -2.1], [1.76, 0.05, 0.03], PAL.yellow, { unlit: true });
  g.box([0, 0.55, -2.11], [0.4, 0.12, 0.03], PAL.white, { unlit: true });

  // Tail spoiler.
  for (const s of [-1, 1]) g.box([s * 0.72, 0.88, -1.86], [0.08, 0.27, 0.3], trim);
  g.box([0, 1.1, -1.94], [1.86, 0.12, 0.44], wing);

  // Wheel arches.
  for (const z of [FRONT_AXLE, REAR_AXLE]) {
    for (const s of [-1, 1]) g.tube([s * 0.9, 0.38, z], [s * (z > 0 ? 0.975 : 1.0), 0.38, z], 0.45, 0.45, 8, PAL.ink);
  }
  return g.build();
}

/** Rear lamps, white for tinting. Lumigrams have one bar right across, Misfires three slashes at each corner. */
function lampGeometry(band: Band): THREE.BufferGeometry {
  const g = new GeoBuilder();
  if (band === 'lumigrams') {
    g.box([0, 0.735, -2.1], [1.76, 0.1, 0.04], 0xffffff);
    return g.build();
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const x = s * (0.42 + i * 0.17);
      g.quad([x, 0.67, -2.12], [x + s * 0.11, 0.67, -2.12], [x + s * 0.2, 0.88, -2.12], [x + s * 0.09, 0.88, -2.12], 0xffffff, [0, 0, -1]);
    }
  }
  return g.build();
}

/** The band's mark between the rear lamps, lit up so that it shows with the sun on the far side. */
function markGeometry(band: Band): THREE.BufferGeometry {
  const g = new GeoBuilder();
  if (band === 'lumigrams') {
    g.star([0, 0.79, -2.12], [1, 0, 0], UP, 0.25, 0.04, PAL.yellow);
  } else {
    const p = (x: number, y: number): V3 => [-x, 0.78 + y, -2.14];
    g.tri(p(0.14, 0.27), p(-0.24, -0.06), p(0.08, -0.06), PAL.white);
    g.tri(p(-0.14, -0.27), p(0.24, 0.06), p(-0.08, 0.06), PAL.white);
  }
  return g.build();
}

export const cometModel: CarModel = {
  shell: bodyGeometry,
  lamps: lampGeometry,
  mark: markGeometry,
  lampSpots: LAMPS,
  hubs: HUBS,
  wheelRadius: WHEEL_RADIUS,
  halfLength: 2.1,
  halfWidth: 0.95,
};

/** For every car, at `WHEEL_RADIUS`; other sizes are scaled from it. */
export function wheelGeometry(): THREE.BufferGeometry {
  const g = new GeoBuilder();
  g.tube([-0.16, 0, 0], [0.16, 0, 0], WHEEL_RADIUS, WHEEL_RADIUS, 10, 0x1c1230);
  for (const s of [-1, 1]) {
    g.tube([s * 0.15, 0, 0], [s * 0.17, 0, 0], WHEEL_RADIUS * 0.72, WHEEL_RADIUS * 0.72, 10, PAL.violet);
    g.star([s * 0.175, 0, 0], [0, 0, 1], UP, WHEEL_RADIUS * 0.66, 0.02, PAL.yellow, false);
  }
  return g.build();
}
