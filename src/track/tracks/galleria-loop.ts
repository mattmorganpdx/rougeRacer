import { nodesFromRoute, type Waypoint } from '../route';
import type { TrackDef, TrackNode, TrackZone, VenueDef } from '../types';

const WIDTH = 16;
/** Everything but the multi-storey is on the flat, at this height. */
const STREET = 2;
const ROOF = 17;

/** A waypoint by the map: metres east and north of the start line, which has the mall to its north. East is -x. */
const at = (east: number, north: number, rest: Partial<Omit<Waypoint, 'x' | 'z'>> = {}): Waypoint => ({ x: 0 - east, y: STREET, z: north, ...rest });

/** Along the front of the mall. */
const front = [at(0, 0, { width: 18 })];

/** Sweepers through the painted car park, and back to the mall's east doors. */
const carPark = [
  at(230, 0, { r: 130, width: 18 }),
  at(370, -80, { r: 105, width: 18 }),
  at(500, -65, { r: 62, width: 18 }),
  at(425, 140, { r: 65, width: 17 }),
  at(325, 108, { r: 120, width: 17 }),
  at(250, 125, { r: 140, width: 16 }),
];

/** The long way: out to the far end of the lot, round the crazy golf, and back in. */
const overflow = [
  at(230, 0, { r: 130, width: 18 }),
  at(370, -80, { r: 105, width: 18 }),
  at(540, -105, { r: 140, width: 18 }),
  at(670, -50, { r: 65, width: 17 }),
  at(680, 95, { r: 60, width: 17 }),
  at(565, 150, { r: 55, width: 17 }),
  at(525, 20, { r: 62, width: 17 }),
  at(345, 40, { r: 65, width: 17 }),
  at(250, 125, { r: 72, width: 16 }),
];

/** From the east doors: the concourse, clockwise round the fountain, out by the north doors, up the ramp, over the roof, down, and home. */
const indoorsAndBack = [
  at(26.5, 125, { r: 40, width: 17 }),
  at(-10, 88.5, { r: 32, width: 18 }),
  at(-55.5, 134, { r: 32, width: 18 }),
  at(-19, 170.5, { r: 40, width: 17 }),
  // The bottom of the multi-storey
  at(-19, 290, { r: 30, width: 16 }),
  at(44, 290, { y: 5, width: 14 }),
  // Up the first drum
  at(98, 290, { y: 9, r: 27, width: 17 }),
  at(98, 344, { y: 14.5, r: 27, width: 17 }),
  at(44, 344, { y: ROOF, width: 15 }),
  at(-156, 344, { y: ROOF, width: 15 }),
  // Down the second
  at(-210, 344, { y: 14.5, r: 27, width: 17 }),
  at(-210, 290, { y: 9, r: 27, width: 17 }),
  at(-156, 290, { y: 5, width: 14 }),
  at(-100, 290, { r: 30, width: 16 }),
  // Palm boulevard
  at(-100, 185, { r: 90, width: 17 }),
  at(-290, 90, { r: 58, width: 18 }),
  at(-205, 0, { r: 65, width: 18 }),
];

const nodes = nodesFromRoute([...front, ...carPark, ...indoorsAndBack], WIDTH);
const longNodes = nodesFromRoute([...front, ...overflow, ...indoorsAndBack], WIDTH);

/** How far round the lap the road passes nearest to a spot on the map, as a fraction. */
function passing(route: readonly TrackNode[], [east, north]: readonly [number, number]): number {
  let [best, distance] = [0, Infinity];
  route.forEach((a, i) => {
    const b = route[(i + 1) % route.length];
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    const t = Math.min(1, Math.max(0, ((0 - east - a.x) * dx + (north - a.z) * dz) / (dx * dx + dz * dz)));
    const d = Math.hypot(a.x + dx * t + east, a.z + dz * t - north);
    if (d < distance) [best, distance] = [(i + t) / route.length, d];
  });
  return best;
}

/** By the map, so that both routes have the same doors. */
function zonesOf(route: readonly TrackNode[]): TrackZone[] {
  const mark = (east: number, north: number) => passing(route, [east, north]);
  const lot = mark(150, 0);
  const eastDoors = mark(190, 125);
  const hallIn = mark(39, 125);
  const hallOut = mark(-19, 183);
  const northDoors = mark(-19, 240);
  const rampIn = mark(12, 290);
  const roof = mark(52, 344);
  const roofEnd = mark(-164, 344);
  const rampOut = mark(-134, 290);
  const home = mark(-120, 0);
  return [
    { kind: 'marquee', from: home, to: 1 + lot },
    { kind: 'carpark', from: lot, to: eastDoors },
    { kind: 'concourse', from: eastDoors, to: hallIn, indoors: true },
    { kind: 'atrium', from: hallIn, to: hallOut, indoors: true },
    { kind: 'concourse', from: hallOut, to: northDoors, indoors: true },
    { kind: 'ramp', from: rampIn, to: roof, indoors: true },
    { kind: 'roof', from: roof, to: roofEnd },
    { kind: 'ramp', from: roofEnd, to: rampOut, indoors: true },
    { kind: 'boulevard', from: rampOut, to: home },
  ];
}

export const galleriaLoop: TrackDef = {
  id: 'galleria-loop',
  name: 'Galleria Loop',
  theme: 'galleria',
  song: 'galleria',
  laps: 4,
  defaultWidth: WIDTH,
  startTime: 48,
  checkpointBonus: 20,
  // From `pnpm balance --tune`, like those of the other layouts
  rivals: {
    lead: { comet: 40, minuet: 45, bluenote: 5, sashay: 15, kickdrum: -10, tantrum: -15, knuckle: -10, drizzle: -5, duchess: 10, manifesto: 5, metronome: -5, seance: 30 },
  },
  checkpoints: [0.355, 0.65],
  zones: zonesOf(nodes),
  nodes,
};

const extended: TrackDef = {
  ...galleriaLoop,
  laps: 3,
  startTime: 43,
  checkpointBonus: 25,
  rivals: {
    slideFrom: 0.85,
    lead: { comet: -35, minuet: 105, bluenote: -35, sashay: -25, kickdrum: -45, tantrum: -20, knuckle: -20, drizzle: -20, duchess: -45, manifesto: -35, metronome: -20, seance: 40 },
  },
  checkpoints: [0.44, 0.705],
  zones: zonesOf(longNodes),
  nodes: longNodes,
};

export const galleriaLoopVenue: VenueDef = {
  id: galleriaLoop.id,
  name: galleriaLoop.name,
  blurb: 'In one door of the mall, round the fountain, and over the roof of the car park.',
  standard: galleriaLoop,
  extended,
  // A first-timer loses more in the multi-storey from this side.
  reverse: {
    startTime: 51,
    rivals: {
      lead: { comet: 45, minuet: 15, bluenote: -10, sashay: -10, kickdrum: -30, tantrum: -20, knuckle: -5, drizzle: -20, duchess: -20, manifesto: -15, metronome: -25, seance: 10 },
    },
  },
};
