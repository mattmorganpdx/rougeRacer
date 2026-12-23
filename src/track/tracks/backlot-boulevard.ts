import { nodesFromRoute, type Waypoint } from '../route';
import type { TrackDef, TrackNode, TrackZone, VenueDef } from '../types';

const WIDTH = 16;

/** Up the main avenue and through the four sets. Driven anticlockwise; east is -x. */
const SETS: readonly Waypoint[] = [
  // Main avenue
  { x: 0, y: 3, z: -70, width: 20 },
  { x: 0, y: 3, z: 250, r: 62, bank: -0.06, width: 19 },
  // Western street
  { x: 130, y: 4, z: 266, r: 400, width: 15 },
  { x: 312, y: 6.5, z: 284, r: 46, bank: 0.05 },
  // Cardboard city, a quick right and left
  { x: 378, y: 8.5, z: 370, r: 46, bank: -0.05 },
  { x: 550, y: 10, z: 378, r: 400, width: 18 },
  // Game show, one wide left
  { x: 765, y: 11, z: 388, r: 66, bank: -0.07, width: 20 },
  // Space, weaving in the dark
  { x: 752, y: 8, z: 158, r: 115, bank: 0.05, width: 17 },
  { x: 950, y: 5, z: 84, r: 120, bank: -0.05 },
];

/** Down past the prop yard, through the trucks and round the fountain. */
const HOME: readonly Waypoint[] = [
  { x: 830, y: 17, z: -276, r: 500, width: 18 },
  { x: 570, y: 14, z: -262, r: 500, width: 18 },
  // Between the trucks
  { x: 286, y: 5, z: -250, r: 50, bank: 0.05 },
  { x: 222, y: 4, z: -318, r: 50, bank: -0.05 },
  // Round the fountain, in one go
  { x: 82, y: 3, z: -318, r: 42, bank: 0.03, width: 17 },
  { x: 12, y: 2, z: -388, r: 40, bank: -0.06, width: 18 },
  { x: -46, y: 2, z: -388, r: 40, bank: -0.06, width: 18 },
  { x: -46, y: 2.5, z: -328, r: 40, bank: -0.06, width: 18 },
  { x: 0, y: 3, z: -282, r: 60, bank: 0.04, width: 19 },
];

const overTheHill: readonly Waypoint[] = [
  { x: 980, y: 7, z: -60, r: 110, bank: 0.04 },
  { x: 1110, y: 14, z: -290, r: 118, bank: -0.07, width: 18 },
];

/** The long way, along two sides of the water tank. */
const roundTheTank: readonly Waypoint[] = [
  { x: 995, y: 5, z: -70, r: 80, bank: 0.05 },
  { x: 1200, y: 4, z: -106, r: 62, bank: -0.07, width: 18 },
  { x: 1235, y: 5, z: -292, r: 58, bank: -0.07, width: 17 },
];

const standardNodes = nodesFromRoute([...SETS, ...overTheHill, ...HOME], WIDTH);
const extendedNodes = nodesFromRoute([...SETS, ...roundTheTank, ...HOME], WIDTH);

type Spot = readonly [x: number, z: number];

/** Lap fraction of the node nearest to a spot. Nodes are evenly spaced. */
function fractionAt(nodes: readonly TrackNode[], [x, z]: Spot): number {
  const far = nodes.map((n) => Math.hypot(n.x - x, n.z - z));
  return far.indexOf(Math.min(...far)) / nodes.length;
}

interface Stretch {
  kind: string;
  from: Spot;
  to: Spot;
  indoors?: true;
}

const ON_THE_LOT: readonly Stretch[] = [
  { kind: 'western', from: [80, 259], to: [284, 281], indoors: true },
  { kind: 'monster', from: [330, 306], to: [456, 375], indoors: true },
  { kind: 'gameshow', from: [555, 378], to: [760, 300], indoors: true },
  { kind: 'space', from: [754, 208], to: [967, 0], indoors: true },
  { kind: 'yard', from: [1010, -286], to: [390, -255] },
  { kind: 'trucks', from: [390, -255], to: [150, -318] },
  { kind: 'gate', from: [150, -318], to: [0, -245] },
];
const TANK: Stretch = { kind: 'tank', from: [1040, -78], to: [1170, -288] };

/** The avenue is what is left either side of the start line. */
function zonesOf(nodes: readonly TrackNode[], stretches: readonly Stretch[]): TrackZone[] {
  const zones = stretches.map(({ from, to, ...rest }) => ({ ...rest, from: fractionAt(nodes, from), to: fractionAt(nodes, to) }));
  return [{ kind: 'avenue', from: fractionAt(nodes, [0, -245]), to: 1 + fractionAt(nodes, [0, 205]) }, ...zones];
}

export const backlotBoulevard: TrackDef = {
  id: 'backlot-boulevard',
  name: 'Backlot Boulevard',
  theme: 'backlot',
  song: 'backlot',
  laps: 3,
  defaultWidth: WIDTH,
  startTime: 44,
  checkpointBonus: 22,
  // From `pnpm balance --tune`, like those of the other layouts
  rivals: {
    slideFrom: 0.85,
    lead: { comet: -35, minuet: -55, bluenote: 5, sashay: -30, kickdrum: -20, tantrum: 20, knuckle: 5, drizzle: -30, duchess: -25, manifesto: -30, metronome: -65, seance: -35 },
  },
  checkpoints: [0.365, 0.67],
  zones: zonesOf(standardNodes, ON_THE_LOT),
  nodes: standardNodes,
};

export const backlotBoulevardVenue: VenueDef = {
  id: backlotBoulevard.id,
  name: backlotBoulevard.name,
  blurb: 'A studio lot at dawn. Four sets, one road, and nobody has yelled cut.',
  standard: backlotBoulevard,
  reverse: {
    rivals: {
      slideFrom: 0.85,
      lead: { comet: -10, minuet: -35, bluenote: 55, sashay: -30, kickdrum: 5, tantrum: 40, knuckle: 15, drizzle: -10, duchess: -5, manifesto: 15, metronome: -45, seance: -25 },
    },
  },
  extended: {
    ...backlotBoulevard,
    startTime: 57,
    checkpointBonus: 24,
    rivals: {
      slideFrom: 0.85,
      lead: { comet: -40, minuet: -55, bluenote: -5, sashay: -35, kickdrum: -45, tantrum: 30, knuckle: -20, drizzle: -30, duchess: -35, manifesto: -35, metronome: -75, seance: -50 },
    },
    zones: zonesOf(extendedNodes, [...ON_THE_LOT, TANK]),
    nodes: extendedNodes,
  },
};
