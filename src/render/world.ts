import * as THREE from 'three';
import type { Track } from '../track/types';
import { TrackField } from './field';
import { HoloGate } from './holo-gate';
import { glareOf } from './light-show';
import type { Detail } from './quality';
import { Showcase } from './showcase';
import type { Steps } from './steps';
import { themeNow } from './themes';
import type { Flight, Scenery } from './themes/types';

/** Materials that stay behind to keep their shaders from being compiled again. All they hold is numbers. */
export const EVERGREEN = new WeakSet<THREE.Material>();

/** Frees everything the GPU holds for `root` and what is in it. */
export function disposeTree(root: THREE.Object3D): void {
  root.removeFromParent();
  const materials = new Set<THREE.Material>();
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh || o instanceof THREE.Points || o instanceof THREE.Line)) return;
    o.geometry.dispose();
    if (o instanceof THREE.InstancedMesh || o instanceof THREE.BatchedMesh) o.dispose();
    for (const m of [o.material].flat()) materials.add(m);
  });
  for (const m of materials) {
    const uniforms = m instanceof THREE.ShaderMaterial ? Object.values(m.uniforms).map((u) => u.value) : [];
    for (const v of [...Object.values(m), ...uniforms]) if (v instanceof THREE.Texture) v.dispose();
    if (!EVERGREEN.has(m)) m.dispose();
  }
}

/** All there is to see of one track: its theme's scenery, the checkpoint gates and the select screen's turntable. */
export class World {
  readonly root = new THREE.Group();
  readonly fog: THREE.Fog;
  /** 0..1, see `glareOf`. */
  readonly glare: number;

  private constructor(
    readonly track: Track,
    readonly field: TrackField,
    readonly scenery: Scenery,
    readonly gates: readonly HoloGate[],
    readonly showcase: Showcase,
    readonly flights: readonly Flight[],
  ) {
    const { color, near, far } = scenery.fog;
    this.fog = new THREE.Fog(color, near, far);
    this.glare = glareOf(color);
    this.root.add(scenery.root, ...gates.map((g) => g.mesh), showcase.group);
  }

  /** Builds one, a few milliseconds at a time. The theme has to have been loaded. */
  static *raise(track: Track): Steps<World> {
    const theme = themeNow(track.def.theme);
    if (!theme) throw new Error(`The theme "${track.def.theme}" for ${track.def.id} is not loaded`);
    const field = new TrackField(track, theme.land);
    yield;
    const scenery = yield* theme.build(field);
    yield;
    const glare = glareOf(scenery.fog.color);
    const gates = track.def.checkpoints.map((f) => new HoloGate(track, f, glare));
    return new World(track, field, scenery, gates, new Showcase(field, scenery.sun), theme.flights);
  }

  /** Shows as much of it as this level of detail has. Costs nothing: what is left out is there, but not drawn. */
  dress({ crowd, extras }: Pick<Detail, 'crowd' | 'extras'>): void {
    this.root.traverse((o) => {
      if (o instanceof THREE.InstancedMesh && o.userData.crowd !== undefined) o.count = Math.ceil(o.userData.crowd * crowd);
      else if (o instanceof THREE.Mesh && o.userData.plain !== undefined) o.geometry.setDrawRange(0, extras ? Infinity : o.userData.plain);
    });
  }

  dispose(): void {
    disposeTree(this.root);
  }
}
