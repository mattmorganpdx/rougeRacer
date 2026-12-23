import { nodesFromRoute } from '../route';
import type { TrackDef, VenueDef } from '../types';

const WIDTH = 16;

/**
 * Driven clockwise seen from above, so the sea is on the left all along the beach.
 * East is -x: a map with north (+z) up has x increasing to the left.
 */
export const neonBoardwalk: TrackDef = {
  id: 'neon-boardwalk',
  name: 'Neon Boardwalk',
  theme: 'boardwalk',
  song: 'boardwalk',
  laps: 3,
  defaultWidth: WIDTH,
  // Runs out at an average lap of 74.7 s. Weighted to the start, so a poor first lap is forgiven more than a poor last one.
  startTime: 48,
  checkpointBonus: 22,
  // Before the pier, and on the climb out of the hairpin
  checkpoints: [0.3, 0.64],
  zones: [
    { kind: 'stage', from: 0.89, to: 1.05 },
    { kind: 'beach', from: 0.05, to: 0.315 },
    { kind: 'tunnel', from: 0.343, to: 0.417, indoors: true },
    { kind: 'city', from: 0.417, to: 0.495 },
    { kind: 'hill', from: 0.495, to: 0.89 },
  ],
  nodes: nodesFromRoute(
    [
      // Stage straight
      { x: 0, y: 3, z: 0, width: 18 },
      // Beachfront sweepers
      { x: 0, y: 2, z: 215, r: 90, bank: 0.07, width: 18 },
      { x: -175, y: 0.5, z: 345, r: 150, bank: 0.06, width: 17 },
      { x: -370, y: 1, z: 305, r: 160, bank: -0.06, width: 17 },
      { x: -545, y: 2, z: 410, r: 105, bank: 0.08, width: 17 },
      // Pier arcade tunnel, with a blind kink
      { x: -725, y: 1.5, z: 290, r: 65, bank: 0.06, width: 15 },
      { x: -715, y: 0.5, z: 100, r: 130, width: 14 },
      // City blocks
      { x: -610, y: 3, z: -30, r: 38 },
      { x: -690, y: 4, z: -130, r: 38, width: 17 },
      // Climb to the billboard hairpin
      { x: -500, y: 6, z: -108, r: 170, bank: -0.04 },
      { x: -325, y: 10.5, z: -165, r: 26, width: 17 },
      { x: -338, y: 13, z: -210, r: 26, width: 17 },
      // Hilltop sweep
      { x: -650, y: 21, z: -235, r: 62, bank: 0.08 },
      { x: -600, y: 21, z: -385, r: 58, bank: 0.08 },
      // Downhill chicane
      { x: -430, y: 16, z: -375, r: 200 },
      { x: -265, y: 9, z: -330, r: 42, bank: 0.04 },
      { x: -190, y: 6, z: -225, r: 42, bank: -0.04 },
      { x: 0, y: 3, z: -240, r: 50, bank: 0.05, width: 17 },
    ],
    WIDTH,
  ),
};

export const neonBoardwalkVenue: VenueDef = {
  id: neonBoardwalk.id,
  name: neonBoardwalk.name,
  blurb: 'Seaside sweepers, a pier with a road through it, and a hill to fall off.',
  standard: neonBoardwalk,
  // On the hilltop, and out of the pier. With the second where the standard layout's first is, a poor last lap ran out just short of it.
  reverse: { checkpoints: [0.36, 0.66] },
};
