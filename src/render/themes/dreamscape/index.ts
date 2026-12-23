import * as THREE from 'three';
import type { Ribbon } from '../../../bonus/types';
import type { TrackField } from '../../field';
import { type Bake, GeoBuilder, norm, SectorBuilder, type V3 } from '../../geometry';
import { Sky } from '../../sky';
import type { Steps } from '../../steps';
import type { Scenery, Theme } from '../types';
import { LOOKS } from './looks';
import { Ocean } from './ocean';
import { Props } from './props';
import { buildDeck } from './road';
import { Show } from './show';

const SECTORS = 16;

/** Only bonus stages have this theme, and what they are on is a `Ribbon`. */
function* build({ track }: TrackField): Steps<Scenery> {
  const ribbon = track as Ribbon;
  const look = LOOKS[track.def.id];
  const root = new THREE.Group();
  const sun = norm(look.sun);
  const from: V3 = norm([-0.35, 0.8, -0.5]);
  const light: Bake = { from, ambient: [0.62, 0.58, 0.72], sky: [0.2, 0.2, 0.22], direct: [0.34, 0.3, 0.28] };

  const sky = new Sky(look.sky, sun, true);
  const ocean = new Ocean(look);
  const sectors = new SectorBuilder(track.length, SECTORS, light);
  const edges = new GeoBuilder();
  yield;
  buildDeck(ribbon, sectors, edges, look);
  yield;
  const edge = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  const props = new Props(ribbon, look, light);
  yield;
  const show = new Show(ribbon, look);
  root.add(sky.group, ocean.mesh, yield* sectors.build(new THREE.MeshBasicMaterial({ vertexColors: true })), new THREE.Mesh(edges.build(), edge), props.group, show.group);

  return {
    root,
    fog: look.fog,
    sun,
    light: { from, ...look.cars, indoors: () => 0 },
    update({ time, camera, sunHeight, stage, calm }) {
      const beat = stage?.beat ?? 0;
      const into = beat - Math.floor(beat);
      sky.update(time, camera, sunHeight ?? sun[1]);
      ocean.update(time, camera.position, into, stage?.racer.car ?? camera.position, calm ? 0.25 : 0.7);
      props.update(time, beat);
      edge.color.setScalar(calm ? 0.9 : 0.72 + 0.28 * Math.exp(-4 * into));
      if (stage) show.update(stage, calm);
    },
  };
}

/** Inside SYNTHIA's imagination, where the Music Videos are: a road through the air over a chequered sea. */
export const dreamscape: Theme = {
  zones: [],
  land: {},
  flights: [
    { at: 0.1, speed: 20, height: 6, lateral: 0 },
    { at: 0.5, speed: 20, height: 9, lateral: 4 },
  ],
  build,
};
