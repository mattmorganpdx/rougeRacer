import * as THREE from 'three';
import type { TrackField } from './field';
import { add, GeoBuilder, mul, type V3 } from './geometry';
import { forwardOf, onRoad } from './road';

/** Sweeping spotlights above the start line. */
export class StageLights {
  readonly mesh: THREE.InstancedMesh;
  private origins: THREE.Vector3[] = [];
  private dummy = new THREE.Object3D();

  /** `colors` go round the six of them. */
  constructor(field: TrackField, colors: readonly number[]) {
    const c = field.track.sampleAt(0);
    for (const side of [-1, 1]) {
      for (const k of [0, 1, 2]) {
        this.origins.push(new THREE.Vector3(...add(onRoad(c, side * (c.width / 2 + 2 + k * 9), 9 - k * 6), mul(forwardOf(c), k * 14))));
      }
    }
    const g = new GeoBuilder();
    const H = 60;
    for (let i = 0; i < 6; i++) {
      const p = (k: number, r: number, y: number): V3 => [Math.cos((k / 6) * Math.PI * 2) * r, y, Math.sin((k / 6) * Math.PI * 2) * r];
      g.quad(p(i, 0.25, 0), p(i + 1, 0.25, 0), p(i + 1, 4, H), p(i, 4, H), 0xffffff);
    }
    const mat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      fog: false,
    });
    this.mesh = new THREE.InstancedMesh(g.build(), mat, this.origins.length);
    this.mesh.frustumCulled = false;
    this.origins.forEach((_, i) => this.mesh.setColorAt(i, new THREE.Color(colors[i % colors.length])));
  }

  update(time: number, camera: THREE.Vector3): void {
    this.mesh.visible = camera.distanceTo(this.origins[0]) < 450;
    if (!this.mesh.visible) return;
    this.origins.forEach((o, i) => {
      this.dummy.position.copy(o);
      this.dummy.rotation.set(Math.sin(time * 0.7 + i * 1.7) * 0.5, 0, Math.cos(time * 0.5 + i * 2.3) * 0.5);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
