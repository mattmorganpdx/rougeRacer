import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { surfaceY } from '../../../track/query';
import { venueTrack } from '../../../track/tracks';
import type { VariantId } from '../../../track/types';
import { TrackField } from '../../field';
import { SectorBuilder, type V3 } from '../../geometry';
import { HEADROOM } from '../../road';
import { SignBuilder } from '../../signs';
import { finish } from '../../steps';
import { laserpeak } from './index';
import { buildIceGuitar, buildObservatory, buildPoster, buildSkiJump, buildSnowman, buildStartGate, buildTunnelSigns, placeIceGuitar, placeObservatory, SkyLift } from './landmarks';
import { MOONRISE } from './palette';
import { buildLake, buildScenery } from './scenery';
import { SIGN_ATLAS } from './signs';

const light = MOONRISE.bake([0, 1, 0]);

describe.each<VariantId>(['standard', 'reverse', 'extended'])('Laser Peak, %s', (variant) => {
  const field = new TrackField(venueTrack('laser-peak', variant), laserpeak.land);
  const { track } = field;
  const sectors = new SectorBuilder(track.length, 4, light);
  const signs = new SignBuilder(SIGN_ATLAS);
  const lift = SkyLift.create(field, sectors, signs, light);
  const observatory = placeObservatory(field);
  const guitar = placeIceGuitar(field);

  it('has room for every landmark', () => {
    expect(lift).not.toBeNull();
    expect(observatory).not.toBeNull();
    expect(guitar).not.toBeNull();
    buildObservatory(field, sectors, signs, observatory!);
    buildIceGuitar(field, sectors, guitar!, 1);
    expect(buildPoster(field, sectors, signs)).not.toBeNull();
    expect(buildSkiJump(field, sectors)).not.toBeNull();
    expect(buildSnowman(field, sectors) !== null).toBe(variant === 'extended');
  });

  it('keeps everything off the road and out of the way of the camera', () => {
    buildStartGate(field, sectors, signs);
    buildTunnelSigns(field, sectors, signs);
    finish(buildScenery(field, sectors, signs, []));
    buildLake(field, sectors, 1, []);
    const found: string[] = [];
    for (const { geometry } of finish(sectors.build(new THREE.MeshBasicMaterial())).children as THREE.Mesh[]) {
      const at = geometry.getAttribute('position');
      // A stride that is not a multiple of three, to take in every corner of the triangles.
      for (let i = 0; i < at.count; i += 2) {
        if (field.clearance(at.getX(i), at.getZ(i)) > 0) continue;
        const p = track.project(at.getX(i), at.getZ(i));
        const up = at.getY(i) - surfaceY(p.sample, p.lateral);
        if (up > -0.3 && up < HEADROOM) found.push(`${up.toFixed(1)} m up at s=${p.s.toFixed(0)}, ${p.lateral.toFixed(1)}`);
      }
    }
    expect(found.slice(0, 5)).toEqual([]);
  }, 60_000);

  it('runs the lift over the road with room to spare for a cabin', () => {
    const { path } = lift!;
    path.slice(1).forEach((b, k) => {
      const a = path[k];
      for (let t = 0; t <= 1; t += 0.02) {
        const at = a.map((v, i) => v + (b[i] - v) * t) as unknown as V3;
        if (field.clearance(at[0], at[2]) > 6) continue;
        const p = track.project(at[0], at[2]);
        expect(at[1] - 5 - p.sample.pos.y, `at s=${p.s.toFixed(0)}`).toBeGreaterThan(HEADROOM);
      }
    });
  });
});
