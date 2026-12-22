import { PAL } from '../palette';
import { arches, bonnetMark, boxLamps, cabin, type Frame, GLASS, glint, hubs, hull, modelOf, pair, plate, ribbon, type Section, SIDES, tailStripe } from './kit';

const BODY: Section[] = [
  [2.45, 0.46, 0.32, 0.54, 0.44, 0.44, 0.54],
  [2.2, 0.72, 0.2, 0.8, 0.46, 0.64, 0.62],
  [1.5, 0.84, 0.17, 0.92, 0.54, 0.74, 0.74],
  [0.3, 0.8, 0.17, 0.85, 0.58, 0.72, 0.82],
  [-0.5, 0.8, 0.17, 0.86, 0.6, 0.76, 0.84],
  [-1.3, 0.88, 0.22, 1.0, 0.64, 0.86, 0.9],
  [-1.9, 0.76, 0.32, 0.88, 0.62, 0.7, 0.82],
  [-2.3, 0.6, 0.42, 0.68, 0.58, 0.6, 0.75],
];

const CABIN: Frame[] = [
  [0.2, 0.64, 0.81, 0.58, 0.83],
  [-0.35, 0.68, 0.83, 0.5, 1.2],
  [-0.95, 0.7, 0.86, 0.48, 1.22],
  [-1.4, 0.64, 0.89, 0.42, 1.08],
  [-1.95, 0.44, 0.8, 0.3, 0.83],
];

const HUBS = hubs(0.36, { x: 0.86, z: 1.52 }, { x: 0.93, z: -1.32 });

/** Azure's: half of it is bonnet, the cabin sits over the back wheels and the tail draws in to a point. */
export const bluenote = modelOf({
  hubs: HUBS,
  wheelRadius: 0.36,
  wheelWidth: 0.3,
  halfLength: 2.35,
  halfWidth: 0.96,
  tail: { y: 0.66, z: -2.33, halfWidth: 0.62, height: 0.1, markSize: 0.21 },
  build(g, paint, band) {
    const { body, accent, trim, lower, roof, wing } = paint;
    hull(g, BODY, paint, [PAL.ink, PAL.ink], [lower, PAL.ink]);
    cabin(g, CABIN, [[roof, GLASS], [GLASS, roof], [roof, GLASS], [roof, roof]]);
    glint(g, CABIN[0], CABIN[1]);
    for (const s of SIDES) {
      const [from, to] = s > 0 ? [0.12, 0.3] : [-0.3, -0.12];
      ribbon(g, BODY.slice(0, 4).map(([z, , , , , , y]) => [z, y]), from, to, wing);
      ribbon(g, CABIN.slice(1).map(([z, , , , y]) => [z, y]), from, to, wing);
    }
    bonnetMark(g, band, paint, [2.1, 0.64], [1.5, 0.745], 0.3);
    boxLamps(g, [0.56, 0.5, 2.2], [0.24, 0.1, 0.14]);
    pair(g, [0.84, 0.84, 0.0], [0.14, 0.1, 0.16], trim);
    // Wings over the front wheels, higher than the bonnet between them.
    for (const s of SIDES) plate(g, [[2.16, 0.56], [1.78, 0.78], [1.3, 0.82], [0.7, 0.76]], s > 0 ? 0.62 : -0.91, s > 0 ? 0.91 : -0.62, body);
    // Gills behind the front wheels.
    for (const z of [0.86, 0.7, 0.54]) pair(g, [0.86, 0.46, z], [0.06, 0.2, 0.07], accent);
    for (const s of SIDES) g.tube([s * 0.13, 0.36, -2.1], [s * 0.13, 0.36, -2.4], 0.09, 0.09, 6, PAL.steel);
    tailStripe(g, 0.46, -2.31, 0.58, accent);
    arches(g, HUBS, 0.45, [0.945, 1.0]);
  },
});
