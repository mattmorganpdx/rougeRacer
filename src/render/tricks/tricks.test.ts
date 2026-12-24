import * as THREE from 'three';
import { expect, it } from 'vitest';
import { createRacers } from '../../race/racers';
import { ROSTER } from '../../race/roster';
import { type Hazard, type TrickId, TRICKS } from '../../race/tricks';
import { venueTrack } from '../../track/tracks';
import { LOOKS, trickMaterials } from '.';
import { WarningSign } from './sign';

/** All that decides which shaders a material needs, as far as those of the tricks differ. */
const shaderOf = (m: THREE.Material) => [m.type, m.transparent, m.side, m.vertexColors, m.blending, m.forceSinglePass, m instanceof THREE.ShaderMaterial ? m.fragmentShader : '', 'map' in m && m.map !== null, 'fog' in m && m.fog].join();

it('has a material of every kind ready before the first trick', () => {
  const track = venueTrack('neon-boardwalk');
  const racers = createRacers(track, ROSTER[0], ROSTER.slice(1, 9), false);
  const scene = { track, racers: new Map(racers.map((r) => [r.id, r])), time: 1, calm: false };
  const ready = new Set(trickMaterials().map(shaderOf));
  const roots = (Object.keys(LOOKS) as TrickId[]).map((kind) => {
    const hazard: Hazard = { id: kind, kind, by: ROSTER[3].id, target: ROSTER[0].id, phase: 'active', time: 1, s: 100, lateral: 0, ...TRICKS[kind].size, advice: 'avoid', decoyed: false };
    return LOOKS[kind](hazard, scene).root;
  });
  const needed = new Set<string>();
  for (const root of [...roots, new WarningSign().root]) root.traverse((o) => o instanceof THREE.Mesh && needed.add(shaderOf(o.material)));
  expect(needed.size).toBeGreaterThan(1);
  expect([...needed].filter((s) => !ready.has(s))).toEqual([]);
});
