import { expect, it } from 'vitest';
import { buildTrack } from '../track/build';
import { trackDefs } from '../track/tracks';
import { TrackField } from './field';
import { Showcase } from './showcase';

it('stands the car out at sea, with the camera looking past it at the sun', () => {
  const field = new TrackField(buildTrack(trackDefs[0]));
  const { x, z } = field.seaDir!;
  const { group, view } = new Showcase(field, [x, 0.15, z]);
  const { x: px, y: py, z: pz } = group.position;
  expect(field.clearance(px, pz)).toBeGreaterThan(250);
  expect(field.seaward(px, pz)).toBeGreaterThan(200);
  expect(py).toBeGreaterThan(field.seaLevel);
  const [dx, dz] = [px - view.x, pz - view.z];
  expect((dx * x + dz * z) / Math.hypot(dx, dz)).toBeCloseTo(1);
});
