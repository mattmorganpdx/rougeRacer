import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { ROSTER } from '../race/roster';
import { venueTrack } from '../track/tracks';
import { carModel } from './car-models';
import { TrackField } from './field';
import { Showcase } from './showcase';
import { boardwalk } from './themes/boardwalk';

const field = new TrackField(venueTrack('neon-boardwalk'), boardwalk.land);
const { x, z } = field.seaDir!;
const showcase = new Showcase(field, [x, 0.15, z]);

it('stands the car out at sea, with the camera looking past it at the sun', () => {
  const { x: px, y: py, z: pz } = showcase.group.position;
  const view = showcase.view(16 / 9);
  expect(field.clearance(px, pz)).toBeGreaterThan(250);
  expect(field.seaward(px, pz)).toBeGreaterThan(200);
  expect(py).toBeGreaterThan(field.seaLevel);
  const [dx, dz] = [px - view.x, pz - view.z];
  expect((dx * x + dz * z) / Math.hypot(dx, dz)).toBeCloseTo(1);
});

/** The part of the window that every car stays inside as it turns, as fractions of its width and height from the middle. */
function swept(aspect: number) {
  const view = showcase.view(aspect);
  const camera = new THREE.PerspectiveCamera(view.fov, aspect, 0.4, 100);
  camera.position.set(view.x, view.y, view.z);
  camera.lookAt(view.tx, view.ty, view.tz);
  camera.updateMatrixWorld();
  const box = new THREE.Box2();
  for (const { car, colors, band } of ROSTER) {
    const at = carModel(car.body).shell(colors, band).getAttribute('position');
    // Every point goes round the same axis, so only the outermost at each height matter.
    const rim = new Map<number, number>();
    for (let i = 0; i < at.count; i++) rim.set(at.getY(i), Math.max(rim.get(at.getY(i)) ?? 0, Math.hypot(at.getX(i), at.getZ(i))));
    for (const [y, r] of rim) {
      for (let a = 0; a < Math.PI * 2; a += 0.05) {
        const p = new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r).add(showcase.group.position).project(camera);
        box.expandByPoint(new THREE.Vector2(p.x / 2, p.y / 2));
      }
    }
  }
  return box;
}

describe('the camera', () => {
  // Measured in the browser: from the end of the longest name to the slanted edge of the stats, and in an upright window
  // from the padlock notice to the top of the stats.
  it.each([
    ['16:9', 16 / 9],
    ['4:3', 4 / 3],
    ['5:4', 5 / 4],
    ['21:9', 21 / 9],
  ])('keeps every car between the panels all the way round at %s', (_, aspect) => {
    const { min, max } = swept(aspect);
    expect(min.x).toBeGreaterThan(-0.17);
    expect(max.x).toBeLessThan(0.217);
    expect(max.x - min.x).toBeGreaterThan(aspect > 16 / 9 ? 0.27 : 0.36);
    expect(min.y).toBeGreaterThan(-0.24);
    expect(max.y).toBeLessThan(0.2);
  });

  it.each([9 / 16, 3 / 4])('and between the panels above and below in an upright window, %f', (aspect) => {
    const { min, max } = swept(aspect);
    expect(min.x).toBeGreaterThan(-0.45);
    expect(max.x).toBeLessThan(0.45);
    expect(min.y).toBeGreaterThan(-0.127);
    expect(max.y).toBeLessThan(0.067);
  });
});
