import type { TrackDef } from '../types';

/** Placeholder loop. The real Neon Boardwalk layout replaces these nodes. */
export const neonBoardwalk: TrackDef = {
  id: 'neon-boardwalk',
  name: 'Neon Boardwalk',
  laps: 3,
  defaultWidth: 16,
  startTime: 60,
  checkpointBonus: 25,
  checkpoints: [0.33, 0.66],
  nodes: [
    { x: 0, y: 0, z: 0 },
    { x: 0, y: 0, z: 200 },
    { x: 40, y: 2, z: 330 },
    { x: 160, y: 8, z: 380 },
    { x: 280, y: 12, z: 320 },
    { x: 300, y: 12, z: 200 },
    { x: 240, y: 8, z: 110 },
    { x: 280, y: 4, z: 0 },
    { x: 240, y: 0, z: -120 },
    { x: 120, y: 0, z: -160 },
    { x: 20, y: 0, z: -110 },
  ],
};
