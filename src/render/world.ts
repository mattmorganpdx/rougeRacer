import * as THREE from 'three';
import type { Track } from '../track/types';
import { TrackField } from './field';
import { HoloGate } from './holo-gate';
import { glareOf } from './light-show';
import { Showcase } from './showcase';
import { themeNow } from './themes';
import type { Flight, Scenery } from './themes/types';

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
    m.dispose();
  }
}

/** All there is to see of one track: its theme's scenery, the checkpoint gates and the select screen's turntable. The theme has to have been loaded. */
export class World {
  readonly root = new THREE.Group();
  readonly field: TrackField;
  readonly scenery: Scenery;
  readonly fog: THREE.Fog;
  /** 0..1, see `glareOf`. */
  readonly glare: number;
  readonly gates: readonly HoloGate[];
  readonly showcase: Showcase;
  readonly flights: readonly Flight[];

  constructor(readonly track: Track) {
    const theme = themeNow(track.def.theme);
    if (!theme) throw new Error(`The theme "${track.def.theme}" for ${track.def.id} is not loaded`);
    this.flights = theme.flights;
    this.field = new TrackField(track, theme.land);
    this.scenery = theme.build(this.field);
    const { color, near, far } = this.scenery.fog;
    this.fog = new THREE.Fog(color, near, far);
    this.glare = glareOf(color);
    this.gates = track.def.checkpoints.map((f) => new HoloGate(track.sampleAt(f * track.length), this.glare));
    this.showcase = new Showcase(this.field, this.scenery.sun);
    this.root.add(this.scenery.root, ...this.gates.map((g) => g.mesh), this.showcase.group);
  }

  dispose(): void {
    disposeTree(this.root);
  }
}
