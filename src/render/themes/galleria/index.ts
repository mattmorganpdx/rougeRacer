import * as THREE from 'three';
import type { Track } from '../../../track/types';
import { Crowd } from '../../crowd';
import { smoothstep, TrackField } from '../../field';
import { mixHex, norm, SectorBuilder } from '../../geometry';
import { PAL } from '../../palette';
import { buildRoad } from '../../road';
import { SignBuilder } from '../../signs';
import { Sky } from '../../sky';
import { StageLights } from '../../stage-lights';
import { buildFloor, buildTerrain } from '../../terrain';
import type { Steps } from '../../steps';
import type { Scenery, Theme } from '../types';
import { buildGarage } from './garage';
import { buildBlock, buildHall, dressConcourses } from './mall';
import { AFTER_HOURS, MALL, MIDDAY } from './palette';
import type { Site } from './plan';
import { roadLook } from './road-look';
import { buildBoulevard, buildCarPark, buildGolf, buildMarquee, buildSkyline, buildYard } from './scenery';
import { SIGN_ATLAS } from './signs';

const SECTORS = 14;
/** Metres to raise the lawns, which `TrackField` puts a metre below the road: to just under the car park. */
const LAWN = 0.55;

/** The same lap with no ups and downs: the land under a multi-storey is as flat as the rest. */
function flattened(track: Track, y: number): TrackField {
  return new TrackField({ ...track, samples: track.samples.map((c) => ({ ...c, bank: 0, pos: { ...c.pos, y } })) });
}

function* build(field: TrackField): Steps<Scenery> {
  const { track } = field;
  const hour = track.def.night ? AFTER_HOURS : MIDDAY;
  const street = Math.min(...track.samples.map((c) => c.pos.y));
  const root = new THREE.Group();
  const sun = norm([-0.7, hour.sunSlope, -0.6]);
  // Scenery is lit from the same side but not so high, so that walls catch it too.
  const from = norm([sun[0], 0.75, sun[2]]);
  const light = hour.bake(from);

  const sky = new Sky(hour.sky, sun, false);
  const n = track.samples.length;
  const middle = track.samples.reduce((a, c) => ({ x: a.x + c.pos.x / n, z: a.z + c.pos.z / n }), { x: 0, z: 0 });

  const sectors = new SectorBuilder(track.length, SECTORS, light);
  const signs = new SignBuilder(SIGN_ATLAS);
  const site: Site = { field, sectors, signs, hour, street };
  yield* buildRoad(field, sectors, roadLook(hour, street));
  buildMarquee(site);
  yield;
  yield* buildCarPark(site);
  yield;
  buildGolf(site);
  yield;
  buildBlock(site);
  yield;
  dressConcourses(site);
  yield;
  const jets = buildHall(site);
  yield;
  buildYard(site);
  yield;
  buildGarage(site);
  yield;
  buildBoulevard(site);
  yield;
  buildSkyline(site, sun);
  yield;
  const crowd = new Crowd(field, sectors, {
    zone: 'marquee',
    risers: [MALL.teal, MALL.rose],
    treads: [MALL.cream, MALL.lemon],
    wall: MALL.pink,
    stripes: [PAL.white, PAL.hotPink],
    shirts: [PAL.hotPink, PAL.cyan, PAL.yellow, PAL.violet, PAL.mint, PAL.orange, PAL.white],
    dim: hour.crowd,
    light: hour.bake,
  });
  const lights = hour.night ? new StageLights(field, [PAL.hotPink, PAL.cyan, PAL.yellow, PAL.mint]) : null;
  yield;
  const lawns = yield* buildTerrain(flattened(track, street), {
    tint: (_, near) => mixHex(MALL.lawnFar, MALL.lawn, near),
    light: { from, ...hour.terrain },
    grid: { color: hour.night ? PAL.hotPink : PAL.white, strength: (g, near) => 0.5 * (1 - near) * smoothstep(60, 120, g.distance) },
  });
  lawns.position.y = LAWN;
  root.add(
    sky.group,
    buildFloor(field.seaLevel, middle, hour.night ? 0x123a4c : 0xb4ecc4),
    lawns,
    yield* sectors.build(new THREE.MeshBasicMaterial({ vertexColors: true })),
    signs.build(),
    crowd.group,
    jets,
  );
  if (lights) root.add(lights.mesh);

  return {
    root,
    fog: hour.fog,
    sun,
    light: { from, ...hour.cars, indoors: () => (hour.night ? 2.5 : 3) },
    update({ time, camera, excitement, sunHeight }) {
      sky.update(time, camera, sunHeight ?? sun[1]);
      crowd.update(time, excitement);
      lights?.update(time, camera.position);
      jets.rotation.y = time * 0.5;
      jets.scale.y = 1 + 0.12 * Math.sin(time * 2.2) + 0.3 * excitement;
    },
  };
}

/** Galleria Loop: a shopping mall and all its parking, at midday, or after closing time. */
export const galleria: Theme = {
  zones: ['marquee', 'carpark', 'concourse', 'atrium', 'ramp', 'roof', 'boulevard'],
  land: {},
  flights: [
    { at: 0.96, speed: 16, height: 5, lateral: 3 },
    { at: 0.36, speed: 15, height: 5, lateral: -2 },
    { at: 0.43, speed: 11, height: 5.4, lateral: 3 },
    { at: 0.61, speed: 15, height: 7, lateral: -3 },
    { at: 0.8, speed: 16, height: 6, lateral: 3 },
    { at: 0.12, speed: 17, height: 9, lateral: 0 },
  ],
  build,
};
