import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import BUDGETS from '../../scripts/budgets.json';
import { ROSTER } from '../race/roster';
import { trackDefs, venues, venueTrack } from '../track/tracks';
import { variantsOf } from '../track/variants';
import { Fleet } from './fleet';
import { DETAIL, LEVELS } from './quality';
import type { Steps } from './steps';
import { loadTheme } from './themes';
import { World } from './world';

/** Drawn besides the venue and the cars: the particles, the name tags, the overlay, the dissolve and a trick or two. */
const REST = 8;

/** Takes anything and draws nothing: signs are painted on a canvas, which Node does not have. */
const nothing: unknown = new Proxy(() => nothing, { get: (_, key) => (key === Symbol.toPrimitive ? () => 0 : nothing), set: () => true });

beforeAll(() => void vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => nothing }) }));
afterAll(() => void vi.unstubAllGlobals());

function count(root: THREE.Object3D): { calls: number; triangles: number } {
  let [calls, triangles] = [0, 0];
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh || o instanceof THREE.Points)) return;
    calls++;
    if (o instanceof THREE.Points) return;
    const { index, attributes, drawRange } = o.geometry;
    const corners = Math.min(index?.count ?? attributes.position.count, drawRange.count);
    triangles += (corners / 3) * (o instanceof THREE.InstancedMesh ? o.count : 1);
  });
  return { calls, triangles };
}

function build(steps: Steps<World>): { world: World; steps: number } {
  for (let n = 1; ; n++) {
    const step = steps.next(true);
    if (step.done) return { world: step.value, steps: n };
  }
}

describe.each(venues.flatMap((v) => variantsOf(v).map((variant) => [`${v.id}, ${variant}`, v.id, variant] as const)))('%s', async (_, venue, variant) => {
  const track = venueTrack(venue, variant);
  await loadTheme(track.def.theme);
  const cars = count(new Fleet(ROSTER.slice(0, 9)).group);

  it('is within the budget even if all of it is in view, has less to draw at every level down, and is built in small steps', () => {
    const { world, steps } = build(World.raise(track));
    const totals = LEVELS.map((level) => {
      world.dress(DETAIL[level]);
      return count(world.root);
    });
    const [high, medium, low] = totals.map((t) => t.triangles);
    expect(totals[0].calls + cars.calls + REST).toBeLessThanOrEqual(BUDGETS.calls);
    expect(high + cars.triangles).toBeLessThan(BUDGETS.triangles);
    expect(medium).toBeLessThan(high * 0.85);
    expect(low).toBeLessThan(high * 0.8);
    expect(steps).toBeGreaterThan(100);

    world.dress(DETAIL.high);
    expect(count(world.root).triangles).toBe(high);
  }, 30_000);
});

it('covers every track there is', () => {
  expect(venues.flatMap(variantsOf)).toHaveLength(trackDefs.length);
});
