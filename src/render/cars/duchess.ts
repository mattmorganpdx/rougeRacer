import { mixHex } from '../geometry';
import { PAL } from '../palette';
import { arches, bonnetMark, cabin, type Frame, flankStripe, GLASS, glint, hubs, hull, modelOf, pair, plate, roundLamps, type Section, SIDES, tailStripe } from './kit';

const BODY: Section[] = [
  [2.36, 0.8, 0.36, 0.88, 0.56, 0.82, 0.76],
  [2.2, 0.86, 0.26, 0.94, 0.58, 0.86, 0.83],
  [0.6, 0.88, 0.24, 0.95, 0.6, 0.86, 0.86],
  [-0.8, 0.88, 0.26, 0.95, 0.6, 0.86, 0.82],
  [-2.25, 0.84, 0.36, 0.95, 0.6, 0.84, 0.76],
  [-2.38, 0.8, 0.42, 0.92, 0.58, 0.82, 0.74],
];

const CABIN: Frame[] = [
  [0.62, 0.74, 0.85, 0.68, 0.87],
  [0.2, 0.76, 0.86, 0.6, 1.28],
  [-0.4, 0.76, 0.85, 0.6, 1.3],
  [-0.85, 0.74, 0.83, 0.58, 1.28],
  [-1.2, 0.72, 0.8, 0.64, 0.83],
];

const HUBS = hubs(0.36, { x: 0.86, z: 1.42 }, { x: 0.86, z: -1.4 });

/** Cortina's: a long low boot between two fins taller than the roof. */
export const duchess = modelOf({
  hubs: HUBS,
  wheelRadius: 0.36,
  wheelWidth: 0.3,
  halfLength: 2.35,
  halfWidth: 1,
  tail: { y: 0.88, z: -2.5, halfWidth: 1.03, height: 0.5, pitch: 0.1, markY: 0.64, markSize: 0.2 },
  build(g, paint, band) {
    const { body, accent, trim, lower, roof, wing } = paint;
    hull(g, BODY, paint, [PAL.steel, PAL.ink], [lower, accent]);
    flankStripe(g, BODY, -0.02, 0.05, PAL.steel);
    cabin(g, CABIN, [[body, GLASS], [GLASS, roof], [roof, roof], [roof, GLASS]]);
    glint(g, CABIN[0], CABIN[1]);
    for (const s of SIDES) {
      const [inner, outer] = s > 0 ? [0.8, 0.94] : [-0.94, -0.8];
      plate(g, [[-0.7, 0.76], [-2.42, 0.56], [-2.54, 1.42], [-2.3, 1.36]], inner, outer, wing, s * 0.15);
    }
    bonnetMark(g, band, paint, [2.0, 0.835], [1.2, 0.85], 0.33);
    roundLamps(g, [0.42, 0.68], 0.66, 2.39, 0.1);
    pair(g, [0.92, 0.88, 0.42], [0.14, 0.12, 0.14], trim);
    for (const z of [2.38, -2.42]) g.box([0, 0.36, z], [1.86, 0.14, 0.14], PAL.steel);
    // One door has come from another car.
    g.quad([0.96, 0.58, 0.45], [0.96, 0.58, -0.45], [0.885, 0.82, -0.45], [0.885, 0.82, 0.45], mixHex(body, accent, 0.4), [1, 0, 0]);
    tailStripe(g, 0.5, -2.4, 0.7, paint);
    arches(g, HUBS, 0.44, [0.97, 0.97]);
  },
});
