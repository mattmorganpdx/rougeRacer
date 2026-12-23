import * as THREE from 'three';
import { Crowd } from '../../crowd';
import { type Ground, smoothstep, type TrackField } from '../../field';
import { mixHex, norm, SectorBuilder, type V3 } from '../../geometry';
import { PAL } from '../../palette';
import { buildRoad } from '../../road';
import { SignBuilder } from '../../signs';
import { Sky } from '../../sky';
import { StageLights } from '../../stage-lights';
import { buildFloor, buildTerrain, type TerrainLook } from '../../terrain';
import type { Steps } from '../../steps';
import type { Scenery, Theme } from '../types';
import { buildIce } from './ice';
import { buildIceGuitar, buildObservatory, buildPoster, buildSkiJump, buildSnowman, buildStartGate, buildTunnelSigns, placeIceGuitar, placeObservatory, SkyLift } from './landmarks';
import { ALPINE, MOONRISE, SMALL_HOURS } from './palette';
import { roadLook } from './road-look';
import { buildLake, buildScenery } from './scenery';
import { SIGN_ATLAS } from './signs';
import { LaserShow, NorthernSky, valleyLights } from './sky-show';
import { LAMPS_EVERY } from './tunnel';

const SECTORS = 14;
/** How far down the plain is, where the towns are. */
const VALLEY = -62;
/** The lake: how far its ice is below the road across it, its radius, and how far it reaches out from the causeway. */
const LAKE = { below: 0.62, radius: 700, out: 260 };

/** Snow up here, dark woods down on the plain. */
const GROUND: Pick<TerrainLook, 'tint' | 'grid'> = {
  tint: ({ y, distance }: Ground, near) => {
    const snow = mixHex(ALPINE.snowAlt, ALPINE.snow, near);
    return mixHex(snow, ALPINE.forest, smoothstep(12, -34, y) * smoothstep(60, 190, distance));
  },
  grid: { color: PAL.cyan, strength: ({ y, distance }) => 0.7 * smoothstep(-12, -40, y) * smoothstep(120, 260, distance) },
};

function* build(field: TrackField): Steps<Scenery> {
  const { track } = field;
  const hour = track.def.night ? SMALL_HOURS : MOONRISE;
  const root = new THREE.Group();
  const S = track.samples;
  const middle: V3 = [S.reduce((a, c) => a + c.pos.x, 0) / S.length, 0, S.reduce((a, c) => a + c.pos.z, 0) / S.length];

  // The moon hangs over the lake, straight out from the middle of the causeway.
  const shore = S[field.landmark('lake', 0.35) ?? 0];
  const way: V3 = norm([shore.pos.x - middle[0], 0, shore.pos.z - middle[2]]);
  const moon = norm([way[0], hour.moonSlope, way[2]]);
  // Scenery is lit as if it were higher than it is drawn, so tops and sides both catch it.
  const from = norm([moon[0], 0.6, moon[2]]);
  const light = hour.bake(from);

  const sky = new Sky(hour.sky, moon, false);
  const north = new NorthernSky(hour, moon);
  const iceLevel = Math.min(...S.map((c) => c.pos.y)) - LAKE.below;
  const lake: V3 = [shore.pos.x + way[0] * LAKE.out, iceLevel, shore.pos.z + way[2] * LAKE.out];
  root.add(
    sky.group,
    north.group,
    buildFloor(VALLEY, { x: middle[0], z: middle[2] }, mixHex(hour.fog.color, 0x000020, 0.45)),
    buildIce(hour.ice, lake, LAKE.radius, moon, hour.fog),
    yield* valleyLights(field, middle, VALLEY),
  );

  yield;

  const sectors = new SectorBuilder(track.length, SECTORS, light);
  const signs = new SignBuilder(SIGN_ATLAS);
  yield* buildRoad(field, sectors, roadLook(hour));
  buildStartGate(field, sectors, signs);
  buildTunnelSigns(field, sectors, signs);
  yield;
  const lift = SkyLift.create(field, sectors, signs, light);
  const observatory = placeObservatory(field);
  if (observatory) buildObservatory(field, sectors, signs, observatory);
  yield;
  const guitar = placeIceGuitar(field);
  if (guitar) buildIceGuitar(field, sectors, guitar, iceLevel);
  yield;
  const [poster, jump, snowman] = [buildPoster(field, sectors, signs), buildSkiJump(field, sectors), buildSnowman(field, sectors)];
  const taken = [
    ...(lift?.feet ?? []),
    ...([[observatory?.spot, 34], [guitar, 24], [poster, 13], [jump, 30], [snowman, 12]] as const).flatMap(([spot, r]) => (spot ? [{ at: spot.base, r }] : [])),
  ];
  yield* buildScenery(field, sectors, signs, taken);
  yield;
  buildLake(field, sectors, iceLevel, taken);

  yield;
  const crowd = new Crowd(field, sectors, {
    zone: 'stage',
    risers: [PAL.cyan, PAL.violet],
    treads: [ALPINE.snow, ALPINE.drift],
    wall: ALPINE.timberDark,
    stripes: [PAL.hotPink, PAL.indigo],
    shirts: [PAL.pink, PAL.cyan, PAL.yellow, PAL.orange, PAL.mint, PAL.red, PAL.white],
    dim: hour.crowd,
    // Under the stage lights.
    light: (from) => ({ from, ambient: [0.7, 0.66, 0.8], sky: [0.15, 0.15, 0.15], direct: [0.3, 0.25, 0.2] }),
  });
  yield;
  const lights = new StageLights(field, [PAL.cyan, PAL.mint, PAL.hotPink, PAL.violet]);
  const lasers = observatory && new LaserShow(observatory.slit);
  root.add(
    yield* buildTerrain(field, { ...GROUND, light: { from, ...hour.terrain } }),
    yield* sectors.build(new THREE.MeshBasicMaterial({ vertexColors: true })),
    signs.build(),
    crowd.group,
    lights.mesh,
  );
  if (lift) root.add(lift.cabins);
  if (lasers) root.add(lasers.mesh);

  return {
    root,
    fog: hour.fog,
    sun: moon,
    light: {
      from,
      ...hour.cars,
      // A pulse for every ring of lamps the car goes under.
      indoors: (s) => 2.3 + 0.6 * Math.cos((s / (LAMPS_EVERY * track.sampleSpacing)) * Math.PI * 2),
    },
    update({ time, camera, excitement, sunHeight }) {
      sky.update(time, camera, sunHeight ?? moon[1]);
      north.update(time, camera);
      crowd.update(time, excitement);
      lights.update(time, camera.position);
      lift?.update(time);
      lasers?.update(time, excitement);
    },
  };
}

/** Laser Peak: a ski resort on a clear night, with a light show from the observatory at the top. */
export const laserpeak: Theme = {
  zones: ['stage', 'village', 'pines', 'ridge', 'descent', 'bowl', 'lake', 'tunnel'],
  land: {
    relief: {
      stage: { rise: 4, rough: 5 },
      village: { rise: 6, rough: 8 },
      pines: { rise: 3, rough: 14 },
      ridge: { rise: -78, rough: 14 },
      descent: { rise: -30, rough: 12 },
      bowl: { rise: 2, rough: 12 },
      tunnel: { rise: 16, rough: 24 },
    },
  },
  flights: [
    { at: 0.475, speed: 16, height: 6, lateral: 3 },
    { at: 0.965, speed: 12, height: 4.5, lateral: -4 },
    { at: 0.6, speed: 17, height: 6, lateral: -3 },
    { at: 0.79, speed: 15, height: 4, lateral: 4 },
    { at: 0.27, speed: 13, height: 6.5, lateral: 2 },
  ],
  build,
};
