import * as THREE from 'three';
import type { TrackSample } from '../../track/types';
import { GeoBuilder, type V3 } from '../geometry';
import { onRoad } from '../road';

/** Flat colours as given; below full opacity it neither hides nor is hidden by the rest of the trick. */
export const paint = (opacity = 1): THREE.MeshBasicMaterial =>
  new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, ...(opacity < 1 && { transparent: true, opacity, depthWrite: false }) });

export function shape(material: THREE.Material, draw: (g: GeoBuilder) => void): THREE.Mesh {
  const g = new GeoBuilder();
  draw(g);
  const mesh = new THREE.Mesh(g.build(), material);
  // They move about, or are long and on a bend.
  mesh.frustumCulled = false;
  return mesh;
}

/** Stands `object` on the road, `up` metres above it, facing the way the road goes. */
export function stand(object: THREE.Object3D, c: TrackSample, lateral: number, up = 0): void {
  const [x, y, z] = onRoad(c, lateral, up);
  object.position.set(x, y, z);
  object.quaternion.setFromRotationMatrix(BASIS.makeBasis(LEFT.crossVectors(UPWARD.copy(c.up), AHEAD.copy(c.tangent)), UPWARD, AHEAD));
}

const BASIS = new THREE.Matrix4();
const [LEFT, UPWARD, AHEAD] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

/** A flat shape lying just over the road: a fan round the middle, `rim` in order. */
export function lay(g: GeoBuilder, rim: readonly (readonly [x: number, z: number])[], y: number, color: number): void {
  const at = (i: number): V3 => [rim[i % rim.length][0], y, rim[i % rim.length][1]];
  rim.forEach((_, i) => g.tri([0, y, 0], at(i), at(i + 1), color, true));
}

/** Points of an ellipse, bent in and out by `wobble`. */
export const oval = (x: number, z: number, count = 18, wobble: (i: number) => number = () => 1): [number, number][] =>
  Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2;
    return [Math.sin(a) * x * wobble(i), Math.cos(a) * z * wobble(i)];
  });
