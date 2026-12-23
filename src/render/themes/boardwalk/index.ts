import * as THREE from 'three';
import { Crowd } from '../../crowd';
import { smoothstep, type TrackField } from '../../field';
import { mixHex, norm, SectorBuilder, type V3 } from '../../geometry';
import { PAL } from '../../palette';
import { buildRoad } from '../../road';
import { SignBuilder } from '../../signs';
import { Sea, Sky } from '../../sky';
import { StageLights } from '../../stage-lights';
import { buildFloor, buildTerrain, type TerrainLook } from '../../terrain';
import type { Steps } from '../../steps';
import type { Scenery, Theme } from '../types';
import { buildBillboard, buildStageArch, buildTunnelSigns, FerrisWheel } from './landmarks';
import { DUSK, NIGHT, SEASIDE } from './palette';
import { roadLook } from './road-look';
import { buildScenery } from './scenery';
import { SIGN_ATLAS } from './signs';
import { RIB_EVERY } from './tunnel';

const SECTORS = 14;

/** Sand by the sea, grass on the hill and a dark plaza everywhere else, with a laser grid out on the plain. */
const GROUND: Pick<TerrainLook, 'tint' | 'grid'> = {
  tint: (g, near) => {
    const tint = mixHex(mixHex(PAL.indigo, PAL.plaza, near), mixHex(SEASIDE.grass, SEASIDE.grassHigh, smoothstep(10, 55, g.y)), grassy(g.hill));
    return mixHex(tint, mixHex(SEASIDE.sand, SEASIDE.sandWet, smoothstep(0.45, 0.8, g.shore)), sandy(g, near));
  },
  grid: { color: 0xff40bf, strength: (g, near) => (1 - sandy(g, near)) * (1 - grassy(g.hill)) * smoothstep(20, 70, g.distance) },
};

const grassy = (hill: number) => Math.min(1, hill * 1.6);
const sandy = ({ shore, zone }: { shore: number; zone: string | null }, near: number) =>
  Math.max(shore > 0 ? smoothstep(0, 0.12, shore) : 0, zone === 'beach' ? near : 0);

function* build(field: TrackField): Steps<Scenery> {
  const { track } = field;
  const hour = track.def.night ? NIGHT : DUSK;
  const { seaDir: sea, seaLevel } = field;
  const root = new THREE.Group();
  const sun: V3 = norm(sea ? [sea.x, hour.sunSlope, sea.z] : [-0.5, hour.sunSlope, 0.85]);
  // Scenery is lit as if the sun were higher than it is drawn, so tops and sides both catch it.
  const from = norm([sun[0], 0.55, sun[2]]);
  const light = hour.bake(from);

  const sky = new Sky(hour.sky, sun, sea !== null);
  root.add(sky.group);
  const n = track.samples.length;
  const middle = track.samples.reduce((a, c) => ({ x: a.x + c.pos.x / n, z: a.z + c.pos.z / n }), { x: 0, z: 0 });
  const water = sea && new Sea({ ...hour.sea, horizon: hour.sky.horizon, fog: hour.fog }, seaLevel, middle, sun);
  root.add(water ? water.mesh : buildFloor(seaLevel, middle, PAL.indigo));

  const sectors = new SectorBuilder(track.length, SECTORS, light);
  const signs = new SignBuilder(SIGN_ATLAS);
  yield* buildRoad(field, sectors, roadLook(hour));
  yield* buildScenery(field, sectors, signs);
  yield;
  buildStageArch(field, sectors, signs);
  buildTunnelSigns(field, sectors, signs);
  buildBillboard(field, sectors, signs);
  yield;
  const crowd = new Crowd(field, sectors, {
    zone: 'stage',
    risers: [PAL.cyan, PAL.hotPink],
    treads: [PAL.plaza, PAL.violet],
    wall: PAL.indigo,
    stripes: [PAL.violet, PAL.indigo],
    shirts: [PAL.pink, PAL.cyan, PAL.yellow, PAL.violet, PAL.mint, PAL.orange, PAL.white],
    dim: hour.crowd,
    light: hour.bake,
  });
  yield;
  const lights = new StageLights(field, [PAL.hotPink, PAL.cyan, PAL.yellow, PAL.violet]);
  const wheel = FerrisWheel.create(field, light);
  yield;
  root.add(
    yield* buildTerrain(field, { ...GROUND, light: { from, ...hour.terrain } }),
    yield* sectors.build(new THREE.MeshBasicMaterial({ vertexColors: true })),
    signs.build(),
    crowd.group,
    lights.mesh,
  );
  if (wheel) root.add(wheel.group);

  return {
    root,
    fog: hour.fog,
    sun,
    light: {
      from,
      ...hour.cars,
      // A pulse for every rib the car goes under.
      indoors: (s) => 2.2 + 0.7 * Math.cos((s / (RIB_EVERY * track.sampleSpacing)) * Math.PI * 2),
    },
    update({ time, camera, excitement, sunHeight }) {
      sky.update(time, camera, sunHeight ?? sun[1]);
      water?.update(time);
      crowd.update(time, excitement);
      lights.update(time, camera.position);
      wheel?.update(time);
    },
  };
}

/** Neon Boardwalk: a seaside city at permanent sunset, or after it. */
export const boardwalk: Theme = {
  zones: ['stage', 'beach', 'tunnel', 'city', 'hill', 'relay'],
  land: { coast: 'beach', relief: { hill: { rise: 14, rough: 46 }, relay: { rise: 5, rough: 16 } } },
  flights: [
    { at: 0.12, speed: 16, height: 6, lateral: -3 },
    { at: 0.335, speed: 14, height: 3.2, lateral: 2 },
    { at: 0.42, speed: 12, height: 5, lateral: -4 },
    { at: 0.55, speed: 13, height: 6.5, lateral: 3 },
    { at: 0.78, speed: 15, height: 8, lateral: 0 },
  ],
  build,
};
