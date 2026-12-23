import * as THREE from 'three';
import { Crowd } from '../../crowd';
import { smoothstep, type TrackField } from '../../field';
import { mixHex, norm, SectorBuilder, type V3 } from '../../geometry';
import { PAL } from '../../palette';
import { buildRoad } from '../../road';
import { SignBuilder } from '../../signs';
import { Sky } from '../../sky';
import { StageLights } from '../../stage-lights';
import { buildFloor, buildTerrain, type TerrainLook } from '../../terrain';
import type { Steps } from '../../steps';
import type { Scenery, Theme } from '../types';
import { buildLandmarks, Fountain } from './landmarks';
import { buildLot } from './lot';
import { DAWN, LOT, NIGHT, STUDIO } from './palette';
import { roadLook } from './road-look';
import { buildSets, PrizeWheel } from './sets';
import { SIGN_ATLAS } from './signs';
import { RIG_EVERY } from './stages';

const SECTORS = 14;
/** Metres from which the sets can be made out through the doors of their stages. Further off they are not drawn. */
const SETS_SEEN_FROM = 240;

/** Tarmac round the stages, lawn at the front gate and dry hills behind the yard and out beyond. */
const tint: TerrainLook['tint'] = (g, near) => {
  const paved = mixHex(LOT.hills, LOT.tarmac, near * (1 - Math.min(1, g.hill * 1.4)));
  const land = mixHex(paved, LOT.hillsHigh, smoothstep(14, 36, g.y) * 0.8);
  return g.zone === 'gate' ? mixHex(land, LOT.lawn, near) : land;
};

function* build(field: TrackField): Steps<Scenery> {
  const { track } = field;
  const hour = track.def.night ? NIGHT : DAWN;
  const root = new THREE.Group();
  // It comes up over the front of the lot, dead ahead on the back straight.
  const sun: V3 = norm([-1, hour.sunSlope, -0.12]);
  // Scenery is lit as if the sun were higher than it is drawn, so tops and sides both catch it.
  const from = norm([-0.75, 0.6, -0.45]);
  const light = hour.bake(from);

  const sky = new Sky(hour.sky, sun, false);
  const n = track.samples.length;
  const middle = track.samples.reduce((a, c) => ({ x: a.x + c.pos.x / n, z: a.z + c.pos.z / n }), { x: 0, z: 0 });
  const paint = new THREE.MeshBasicMaterial({ vertexColors: true });

  const outdoors = new SectorBuilder(track.length, SECTORS, light);
  const indoors = new SectorBuilder(track.length, SECTORS, STUDIO);
  const signs = new SignBuilder(SIGN_ATLAS);
  yield* buildRoad(field, outdoors, roadLook(field, hour));
  buildSets(field, indoors, signs);
  yield;
  const taken = buildLandmarks(field, outdoors, signs);
  yield;
  yield* buildLot(field, outdoors, signs, taken);
  yield;
  const crowd = new Crowd(field, outdoors, {
    zone: 'avenue',
    risers: [LOT.teal, LOT.coral],
    treads: [LOT.cream, LOT.sand],
    wall: LOT.tealDark,
    stripes: [LOT.cream, LOT.coral],
    shirts: [PAL.pink, PAL.cyan, PAL.yellow, LOT.coral, PAL.mint, PAL.white, 0x3f8ae0],
    dim: hour.crowd,
    light: hour.bake,
  });
  yield;
  const lights = new StageLights(field, [0xfff0b0, LOT.orange, PAL.cyan]);
  const sets = yield* indoors.build(paint);
  const wheel = PrizeWheel.create(field, paint);
  const fountain = Fountain.create(field, light, paint);
  root.add(
    sky.group,
    buildFloor(field.seaLevel, middle, hour.floor),
    yield* buildTerrain(field, { tint, light: { from, ...hour.terrain } }),
    yield* outdoors.build(paint),
    sets,
    signs.build(),
    crowd.group,
    lights.mesh,
  );
  if (wheel) root.add(wheel.group);
  if (fountain) root.add(fountain.group);

  return {
    root,
    fog: hour.fog,
    sun,
    light: {
      from,
      ...hour.cars,
      // Brighter under each row of lamps.
      indoors: (s) => 2.9 + 0.4 * Math.cos((s / (RIG_EVERY * track.sampleSpacing)) * Math.PI * 2),
    },
    update({ time, camera, excitement, sunHeight }) {
      sky.update(time, camera, sunHeight ?? sun[1]);
      crowd.update(time, excitement);
      lights.update(time, camera.position);
      for (const set of sets.children as THREE.Mesh[]) {
        const { center, radius } = set.geometry.boundingSphere!;
        set.visible = camera.position.distanceTo(center) < radius + SETS_SEEN_FROM;
      }
      wheel?.update(time);
      fountain?.update(time);
    },
  };
}

/** Backlot Boulevard: a television studio at dawn, with four sets the road goes through. Or the same after everyone has gone home. */
export const backlot: Theme = {
  zones: ['avenue', 'western', 'monster', 'gameshow', 'space', 'yard', 'trucks', 'gate', 'tank'],
  land: { relief: { yard: { rise: 4, rough: 26 } } },
  flights: [
    { at: 0.02, speed: 15, height: 6, lateral: -4 },
    { at: 0.205, speed: 14, height: 3.6, lateral: 2 },
    { at: 0.285, speed: 13, height: 4.4, lateral: -2 },
    { at: 0.4, speed: 13, height: 3.4, lateral: 0 },
    { at: 0.6, speed: 17, height: 7, lateral: 3 },
    { at: 0.86, speed: 13, height: 7, lateral: -3 },
  ],
  build,
};
