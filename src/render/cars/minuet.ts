import { PAL } from '../palette';
import { arches, bonnetMark, cabin, type Frame, flankStripe, GLASS, glint, hubs, hull, modelOf, pair, roundLamps, type Section, tailStripe } from './kit';

const BODY: Section[] = [
  [1.68, 0.66, 0.3, 0.74, 0.44, 0.66, 0.66],
  [1.56, 0.74, 0.2, 0.8, 0.5, 0.72, 0.76],
  [0.95, 0.77, 0.18, 0.83, 0.58, 0.75, 0.88],
  [-1.3, 0.77, 0.2, 0.83, 0.62, 0.77, 0.93],
  [-1.6, 0.74, 0.28, 0.82, 0.62, 0.77, 0.92],
  [-1.68, 0.7, 0.34, 0.79, 0.6, 0.74, 0.88],
];

const CABIN: Frame[] = [
  [0.98, 0.72, 0.87, 0.66, 0.89],
  [0.42, 0.75, 0.89, 0.62, 1.47],
  [-0.4, 0.76, 0.91, 0.63, 1.52],
  [-0.55, 0.76, 0.91, 0.63, 1.52],
  [-1.2, 0.76, 0.93, 0.62, 1.5],
  [-1.42, 0.76, 0.93, 0.61, 1.48],
  [-1.64, 0.74, 0.92, 0.7, 0.94],
];

const HUBS = hubs(0.29, { x: 0.76, z: 1.16 }, { x: 0.76, z: -1.18 });

/** Kit's: tall, narrow and as short as it can be, with a wheel at each corner. */
export const minuet = modelOf({
  hubs: HUBS,
  wheelRadius: 0.29,
  wheelWidth: 0.24,
  halfLength: 1.7,
  halfWidth: 0.84,
  tail: { y: 0.77, z: -1.7, halfWidth: 0.72, height: 0.14, markSize: 0.23 },
  build(g, paint, band) {
    const { body, accent, trim, lower, roof, wing } = paint;
    hull(g, BODY, paint, [PAL.ink, body], [lower, PAL.ink]);
    flankStripe(g, BODY, -0.1, 0.02, accent);
    cabin(g, CABIN, [[body, GLASS], [GLASS, roof], [body, roof], [GLASS, roof], [body, roof], [body, GLASS]]);
    glint(g, CABIN[0], CABIN[1]);
    bonnetMark(g, band, paint, [1.52, 0.77], [1.0, 0.875], 0.27);
    roundLamps(g, [0.5], 0.6, 1.72, 0.14);
    pair(g, [0.86, 0.92, 0.66], [0.14, 0.14, 0.12], trim);
    g.box([0, 0.3, 1.66], [1.5, 0.12, 0.12], PAL.steel);
    tailStripe(g, 0.48, -1.7, 0.76, accent);
    // A lip over the rear window, on a car with no room for a wing.
    g.box([0, 1.47, -1.5], [1.34, 0.09, 0.36], wing);
    arches(g, HUBS, 0.37, [0.85, 0.85]);
  },
});
