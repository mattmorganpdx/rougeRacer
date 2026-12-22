import { PAL } from '../palette';
import { arches, bonnetMark, cabin, type Frame, GLASS, glint, hubs, hull, modelOf, pair, ribbon, roundLamps, type Section, SIDES, tailStripe } from './kit';

const BODY: Section[] = [
  [2.25, 0.8, 0.34, 0.88, 0.52, 0.84, 0.8],
  [2.1, 0.86, 0.24, 0.93, 0.54, 0.87, 0.85],
  [1.2, 0.88, 0.22, 0.95, 0.6, 0.87, 0.88],
  [0.35, 0.88, 0.22, 0.91, 0.62, 0.83, 0.91],
  [-0.6, 0.88, 0.24, 0.93, 0.68, 0.85, 0.95],
  [-1.3, 0.9, 0.3, 1.02, 0.78, 0.93, 1.05],
  [-2.1, 0.88, 0.38, 0.98, 0.76, 0.92, 1.04],
  [-2.2, 0.86, 0.44, 0.96, 0.74, 0.9, 1.0],
];

const CABIN: Frame[] = [
  [0.35, 0.76, 0.9, 0.7, 0.92],
  [-0.1, 0.78, 0.93, 0.64, 1.36],
  [-0.75, 0.78, 0.98, 0.64, 1.38],
  [-1.0, 0.78, 1.0, 0.64, 1.36],
  [-1.35, 0.76, 1.05, 0.68, 1.07],
];

const HUBS = hubs(0.38, { x: 0.86, z: 1.42 }, { x: 0.94, z: -1.3 });

/** Rev's: square shoulders higher at the back than the front, and an engine too big for its bonnet. */
export const kickdrum = modelOf({
  hubs: HUBS,
  wheelRadius: 0.38,
  wheelWidth: 0.4,
  halfLength: 2.2,
  halfWidth: 1,
  tail: { y: 0.86, z: -2.22, halfWidth: 0.86, height: 0.2 },
  build(g, paint, band) {
    const { trim, lower, roof, wing } = paint;
    hull(g, BODY, paint, [PAL.steel, PAL.ink], [lower, PAL.ink]);
    cabin(g, CABIN, [[roof, GLASS], [GLASS, roof], [roof, roof], [roof, GLASS]]);
    glint(g, CABIN[0], CABIN[1]);
    for (const s of SIDES) {
      const [from, to] = s > 0 ? [0.14, 0.44] : [-0.44, -0.14];
      ribbon(g, BODY.slice(0, 4).map(([z, , , , , , y]) => [z, y]), from, to, wing);
      ribbon(g, CABIN.slice(1, 4).map(([z, , , , y]) => [z, y]), from, to, wing);
      ribbon(g, [[-1.35, 1.053], [-2.1, 1.04]], from, to, wing);
      for (const z of [1.0, 0.8, 0.6]) g.tube([s * 0.5, 0.86, z], [s * 0.76, 0.98, z - 0.1], 0.07, 0.07, 5, PAL.steel);
      g.tube([s * 0.95, 0.24, 0.8], [s * 0.95, 0.24, -0.72], 0.08, 0.08, 6, PAL.steel);
    }
    // The blower.
    g.box([0, 0.85, 0.82], [0.46, 0.36, 0.66], PAL.steel);
    g.box([0, 1.21, 0.86], [0.66, 0.24, 0.5], trim);
    g.box([0, 1.25, 1.12], [0.56, 0.16, 0.03], PAL.ink);
    bonnetMark(g, band, paint, [2.0, 0.853], [1.4, 0.874], 0.27);
    roundLamps(g, [0.44, 0.7], 0.66, 2.28, 0.1);
    g.box([0, 0.36, 2.26], [1.8, 0.12, 0.12], PAL.steel);
    pair(g, [0.92, 0.93, 0.16], [0.14, 0.12, 0.14], trim);
    tailStripe(g, 0.58, -2.22, 0.9, paint);
    // Not in the second colour: a bright bar across the tail is how to know the Sashay from behind.
    g.box([0, 1.02, -2.1], [1.84, 0.1, 0.22], PAL.ink);
    arches(g, HUBS, 0.48, [0.97, 1.04]);
  },
});
