import { neonBoardwalk } from '../track/tracks/neon-boardwalk';
import { nodesFromRoute, type Waypoint } from '../track/route';
import type { TrackDef, VenueDef } from '../track/types';

/**
 * Stand-ins for a full tour, to lay out and test the screens with: awkward shapes for a map, names and lines as long as
 * they come, an extended route. They look and sound like Neon Boardwalk and are not made to be raced.
 */
function fake(id: string, name: string, blurb: string, laps: number, route: Waypoint[], extended?: Waypoint[]): VenueDef {
  const def = (nodes: Waypoint[]): TrackDef => ({ ...neonBoardwalk, id, name, laps, nodes: nodesFromRoute(nodes, neonBoardwalk.defaultWidth) });
  return { id, name, blurb, standard: def(route), extended: extended && def(extended) };
}

const corners = (points: [x: number, z: number, r?: number][]): Waypoint[] => points.map(([x, z, r]) => (r ? { x, y: 2, z, r } : { x, y: 2, z }));

/** East to west along the start straight, and about ten times as wide as it is deep. */
export const thinVenue = fake(
  'fake-thin',
  'Laser Peak',
  'Up one side of a very long mountain and down the other, with a view of both and time for neither.',
  2,
  corners([[0, 0], [-700, 0, 50], [-720, 120, 50], [700, 140, 50], [720, 0, 50]]),
);

/** The same standing up. */
export const tallVenue = fake(
  'fake-tall',
  'Backlot Boulevard',
  'Four sets, three genres and one take. Mind the cables.',
  3,
  corners([[0, 0], [0, 700, 50], [-130, 720, 50], [-150, -700, 50], [0, -720, 50]]),
);

export const compactVenue = fake(
  'fake-compact',
  'Galleria Loop',
  'Once round the food court, up the car park and out past perfume.',
  5,
  corners([[0, 0], [0, 220, 40], [-300, 220, 40], [-300, -120, 40], [0, -120, 40]]),
  corners([[0, 0], [0, 320, 40], [-400, 320, 40], [-400, -120, 40], [0, -120, 40]]),
);

export const fakeVenues: readonly VenueDef[] = [compactVenue, thinVenue, tallVenue];
