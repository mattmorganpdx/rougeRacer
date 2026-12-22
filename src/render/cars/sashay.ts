import { PAL } from '../palette';
import { arches, bonnetMark, boxLamps, cabin, type Frame, GLASS, glint, hubs, hull, modelOf, pair, plate, ribbon, type Section, SIDES, tailStripe } from './kit';

const BODY: Section[] = [
  [2.15, 0.72, 0.18, 0.8, 0.36, 0.68, 0.48],
  [1.9, 0.84, 0.14, 0.9, 0.42, 0.78, 0.58],
  [1.1, 0.86, 0.14, 0.92, 0.54, 0.8, 0.74],
  [0.4, 0.86, 0.14, 0.92, 0.58, 0.8, 0.82],
  [-1.2, 0.88, 0.16, 0.94, 0.64, 0.84, 0.88],
  [-1.9, 0.84, 0.28, 0.94, 0.68, 0.86, 0.94],
  [-2.1, 0.8, 0.36, 0.92, 0.68, 0.86, 0.96],
];

const CABIN: Frame[] = [
  [0.8, 0.72, 0.78, 0.64, 0.8],
  [0.15, 0.76, 0.83, 0.54, 1.22],
  [-0.3, 0.78, 0.85, 0.5, 1.33],
  [-0.85, 0.78, 0.87, 0.46, 1.3],
  [-1.4, 0.76, 0.89, 0.42, 1.15],
  [-2.0, 0.7, 0.92, 0.34, 0.97],
];

const HUBS = hubs(0.35, { x: 0.94, z: 1.32 }, { x: 0.98, z: -1.3 });

/** Shay's: one curve from the windscreen to a kicked-up tail, over wheels that no longer fit under the body. */
export const sashay = modelOf({
  hubs: HUBS,
  wheelRadius: 0.35,
  wheelWidth: 0.34,
  halfLength: 2.15,
  halfWidth: 1,
  tail: { y: 1.09, z: -2.34, halfWidth: 0.84, height: 0.07, markY: 0.76, markSize: 0.24 },
  build(g, paint, band) {
    const { body, accent, trim, lower, roof, wing } = paint;
    hull(g, BODY, paint, [PAL.ink, trim], [lower, body]);
    cabin(g, CABIN, [[roof, GLASS], [GLASS, roof], [GLASS, roof], [roof, GLASS], [roof, GLASS]]);
    glint(g, CABIN[0], CABIN[1]);
    // A spine between two narrow rear windows.
    ribbon(g, CABIN.slice(3).map(([z, , , , y]) => [z, y]), -0.13, 0.13, body);
    bonnetMark(g, band, paint, [1.6, 0.63], [0.9, 0.77], 0.34);
    boxLamps(g, [0.58, 0.44, 2.04], [0.3, 0.1, 0.12]);
    pair(g, [0.94, 0.82, 0.5], [0.14, 0.12, 0.16], trim);
    for (const s of SIDES) {
      for (const x of [0.44, 0.62]) g.tube([s * x, 0.32, -1.9], [s * x, 0.32, -2.2], 0.07, 0.07, 6, PAL.steel);
    }
    tailStripe(g, 0.52, -2.12, 0.88, accent);
    // The ducktail, and a splitter to match.
    plate(g, [[-1.72, 0.92], [-2.12, 0.94], [-2.34, 1.18], [-2.3, 1.24], [-2.0, 1.06]], -0.88, 0.88, wing);
    g.box([0, 0.12, 2.06], [1.7, 0.05, 0.34], wing);
    // Flares.
    arches(g, HUBS, 0.54, [1.0, 1.04], wing);
    arches(g, HUBS, 0.44, [1.02, 1.06]);
  },
});
