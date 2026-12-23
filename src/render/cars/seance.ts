import { PAL } from '../palette';
import { arches, bonnetMark, cabin, type Frame, GLASS, glint, hubs, hull, modelOf, pair, plate, roundLamps, type Section, SIDES, tailStripe } from './kit';

const BODY: Section[] = [
  [2.24, 0.42, 0.3, 0.5, 0.46, 0.4, 0.58],
  [2.05, 0.64, 0.22, 0.74, 0.48, 0.58, 0.7],
  [1.5, 0.78, 0.18, 0.88, 0.54, 0.7, 0.82],
  [0.6, 0.8, 0.17, 0.9, 0.58, 0.72, 0.88],
  [-0.4, 0.8, 0.17, 0.9, 0.58, 0.72, 0.88],
  [-1.4, 0.74, 0.18, 0.84, 0.56, 0.6, 0.82],
  [-2.0, 0.54, 0.24, 0.64, 0.54, 0.4, 0.74],
  [-2.24, 0.42, 0.3, 0.5, 0.52, 0.3, 0.68],
];

const CABIN: Frame[] = [
  [0.95, 0.5, 0.85, 0.4, 0.88],
  [0.5, 0.64, 0.87, 0.46, 1.2],
  [0.0, 0.66, 0.88, 0.48, 1.3],
  [-0.6, 0.62, 0.87, 0.42, 1.24],
  [-1.3, 0.46, 0.83, 0.24, 1.02],
  [-1.95, 0.24, 0.75, 0.08, 0.78],
];

const HUBS = hubs(0.33, { x: 0.8, z: 1.3 }, { x: 0.66, z: -1.3 });

/** Fugue's: a drop of something, blunt end first, with its back wheels covered up and the two aerials of a theremin. */
export const seance = modelOf({
  hubs: HUBS,
  wheelRadius: 0.33,
  wheelWidth: 0.24,
  halfLength: 2.25,
  halfWidth: 0.9,
  tail: { y: 0.6, z: -2.27, halfWidth: 0.46, height: 0.14, pitch: 0.09, markY: 0.9, markSize: 0.12 },
  build(g, paint, band) {
    const { body, accent, trim, lower, roof, wing } = paint;
    const offside = paint.offside ?? body;
    hull(g, BODY, paint, [PAL.ink, body], [lower, PAL.ink]);
    cabin(g, CABIN, [[GLASS, GLASS], [GLASS, GLASS], [GLASS, roof], [roof, roof], [roof, roof]]);
    glint(g, CABIN[0], CABIN[1]);
    bonnetMark(g, band, paint, [1.9, 0.735], [1.2, 0.85], 0.26);
    roundLamps(g, [0.42], 0.52, 2.2, 0.13);
    pair(g, [0.86, 0.82, 0.62], [0.16, 0.08, 0.14], trim);
    // Spats: nobody has seen what is under them.
    for (const s of SIDES) {
      plate(g, [[-0.72, 0.14], [-0.78, 0.6], [-1.3, 0.74], [-1.86, 0.56], [-1.9, 0.16]], s > 0 ? 0.76 : -0.9, s > 0 ? 0.9 : -0.76, s > 0 ? body : offside);
    }
    // A fin down the spine, which the mark hangs from.
    plate(g, [[-1.2, 0.98], [-1.9, 0.74], [-2.24, 0.66], [-2.26, 1.04]], -0.035, 0.035, wing);
    // One straight aerial for how high, one loop for how loud.
    g.tube([-0.5, 0.78, -1.5], [-0.5, 1.6, -1.56], 0.025, 0.02, 5, PAL.steel);
    g.tube([-0.5, 1.56, -1.56], [-0.5, 1.63, -1.56], 0.05, 0.05, 6, accent, true);
    const loop = [[0.46, 0.8], [0.74, 0.86], [0.82, 0.98], [0.72, 1.08], [0.44, 1.02]] as const;
    loop.slice(1).forEach(([x, y], i) => g.tube([loop[i][0], loop[i][1], -1.5], [x, y, -1.5], 0.028, 0.028, 5, PAL.steel));
    tailStripe(g, 0.42, -2.26, 0.4, paint);
    arches(g, HUBS.slice(0, 2), 0.41, [0.905, 0.905]);
  },
});
