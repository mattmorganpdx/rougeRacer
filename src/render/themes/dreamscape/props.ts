import * as THREE from 'three';
import type { Ribbon } from '../../../bonus/types';
import { type Bake, GeoBuilder, rng, type V3 } from '../../geometry';
import { PAL } from '../../palette';
import type { Look } from './looks';

/** All of them are made about a metre long and then blown up. */
function keytar(light: Bake): THREE.BufferGeometry {
  const g = new GeoBuilder(light);
  g.box([0, -0.05, 0], [0.24, 0.1, 0.72], PAL.hotPink, { top: PAL.white });
  g.box([0.05, -0.04, 0.4], [0.16, 0.08, 0.16], PAL.violet);
  g.box([-0.09, -0.04, 0.62], [0.09, 0.07, 0.5], PAL.violet, { top: PAL.cyan });
  g.box([-0.09, -0.05, 0.9], [0.14, 0.09, 0.1], PAL.yellow);
  g.box([-0.14, -0.045, -0.36], [0.1, 0.09, 0.16], PAL.hotPink);
  const KEYS = 14;
  for (let i = 0; i < KEYS; i++) {
    const z = -0.32 + (i + 0.5) * (0.62 / KEYS);
    g.box([0.04, 0.05, z], [0.14, 0.02, 0.62 / KEYS - 0.006], PAL.white, { unlit: true });
    if (![2, 6, 9, 13].includes(i)) g.box([0.005, 0.07, z + 0.31 / KEYS], [0.075, 0.018, 0.022], PAL.ink, { unlit: true });
  }
  g.star([-0.06, 0.056, -0.22], [1, 0, 0], [0, 0, 1], 0.05, 0.01, PAL.yellow);
  return g.build();
}

/** Standing up, with two holes for its reels. */
function cassette(light: Bake, label: number): THREE.BufferGeometry {
  const g = new GeoBuilder(light);
  const slab = (x: number, y: number, w: number, h: number, z: number, d: number, tone: number, unlit = false) => g.box([x, y - h / 2, z], [w, h, d], tone, { unlit });
  slab(0, 0, 1, 0.64, 0, 0.1, 0x2c2350);
  slab(0, -0.25, 0.7, 0.13, 0, 0.13, 0x3a2f68);
  for (const face of [-1, 1]) {
    slab(0, 0.05, 0.88, 0.42, face * 0.052, 0.012, PAL.white, true);
    slab(0, 0.2, 0.88, 0.1, face * 0.056, 0.012, label, true);
    slab(0, -0.13, 0.88, 0.05, face * 0.056, 0.012, PAL.yellow, true);
    slab(0, 0.03, 0.56, 0.2, face * 0.06, 0.012, 0x140a2e, true);
  }
  return g.build();
}

/** Turns on its own axis, z, in either face of a cassette. */
function reel(light: Bake): THREE.BufferGeometry {
  const g = new GeoBuilder(light);
  g.tube([0, 0, -0.072], [0, 0, 0.072], 0.085, 0.085, 12, 0x8a5a3c);
  g.tube([0, 0, -0.078], [0, 0, 0.078], 0.05, 0.05, 12, PAL.white, true);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI;
    const [c, s] = [Math.cos(a) * 0.045, Math.sin(a) * 0.045];
    for (const z of [-0.081, 0.081]) g.quad([c - s * 0.2, s + c * 0.2, z], [c + s * 0.2, s - c * 0.2, z], [-c + s * 0.2, -s - c * 0.2, z], [-c - s * 0.2, -s + c * 0.2, z], PAL.ink, [0, 0, z], true);
  }
  return g.build();
}

function record(light: Bake, label: number): THREE.BufferGeometry {
  const g = new GeoBuilder(light);
  g.tube([0, 0, -0.012], [0, 0, 0.012], 0.5, 0.5, 28, 0x1c1236);
  for (const [r, tone] of [[0.44, 0x33245c], [0.36, 0x1c1236], [0.3, 0x33245c], [0.24, 0x1c1236]]) g.tube([0, 0, -0.014 - (0.5 - r) * 0.02], [0, 0, 0.014 + (0.5 - r) * 0.02], r, r, 28, tone);
  g.tube([0, 0, -0.022], [0, 0, 0.022], 0.17, 0.17, 20, label, true);
  g.tube([0, 0, -0.025], [0, 0, 0.025], 0.03, 0.03, 8, PAL.ink, true);
  g.star([0, 0.09, 0], [1, 0, 0], [0, 1, 0], 0.045, 0.03, PAL.white);
  return g.build();
}

interface Floater {
  at: V3;
  size: number;
  facing: number;
  tilt: number;
  phase: number;
}

/** Radians from the middle of a cassette, in the size of the cassette, to each reel. */
const REELS = [-0.17, 0.17];

/** What floats past: giant keytars, cassettes with their reels going round, and records. */
export class Props {
  readonly group = new THREE.Group();
  private sets: { mesh: THREE.InstancedMesh; floaters: Floater[]; place(f: Floater, time: number, beat: number): THREE.Matrix4 }[] = [];
  private spot = new THREE.Object3D();
  private wheel = new THREE.Object3D();

  constructor(ribbon: Ribbon, { props, meters }: Look, light: Bake) {
    const rand = rng(ribbon.chart.gates.length);
    const paint = new THREE.MeshBasicMaterial({ vertexColors: true });
    const { spot, wheel } = this;
    /** One after the other along the road, left and right of it by turns. */
    const scatter = (count: number, size: [number, number], out: [number, number], offset: number): Floater[] =>
      Array.from({ length: count }, (_, i) => {
        const c = ribbon.sampleAt(ribbon.sAt(((i + offset + rand() * 0.5) / count) * (ribbon.chart.beats + 14)));
        const side = i % 2 ? 1 : -1;
        const big = size[0] + rand() * (size[1] - size[0]);
        const away = side * (c.width / 2 + big * 0.55 + out[0] + rand() * (out[1] - out[0]));
        return {
          at: [c.pos.x + c.right.x * away, c.pos.y + 4 + rand() * 30, c.pos.z + c.right.z * away],
          size: big,
          facing: Math.atan2(c.tangent.x, c.tangent.z) + Math.PI + side * (0.35 + rand() * 0.4),
          tilt: side * (0.15 + rand() * 0.35),
          phase: rand() * 6,
        };
      });
    const instanced = (geometry: THREE.BufferGeometry, count: number) => {
      const mesh = new THREE.InstancedMesh(geometry, paint, Math.max(1, count));
      mesh.count = count;
      mesh.frustumCulled = false;
      this.group.add(mesh);
      return mesh;
    };
    /** Bobbing about where it is, turned this way. */
    const float = (f: Floater, time: number, x: number, z: number) => {
      spot.position.set(f.at[0], f.at[1] + Math.sin(time * 0.6 + f.phase) * 2.5, f.at[2]);
      spot.scale.setScalar(f.size);
      spot.rotation.set(x, f.facing, z, 'YXZ');
      spot.updateMatrix();
      return spot.matrix;
    };

    const keytars = scatter(props.keytars, [38, 74], [8, 50], 0);
    this.sets.push({
      mesh: instanced(keytar(light), keytars.length),
      floaters: keytars,
      // Tipped up towards the road, so that the keys show.
      place: (f, time) => float(f, time, 0.9 + Math.sin(time * 0.4 + f.phase) * 0.15, f.tilt * 2 + Math.sin(time * 0.3 + f.phase) * 0.2),
    });
    const cassettes = scatter(props.cassettes, [34, 60], [6, 40], 0.4);
    const tape = (f: Floater, time: number) => float(f, time, -0.1, f.tilt * 0.8 + Math.sin(time * 0.5 + f.phase) * 0.08);
    this.sets.push({ mesh: instanced(cassette(light, meters[0]), cassettes.length), floaters: cassettes, place: tape });
    for (const x of REELS) {
      this.sets.push({
        mesh: instanced(reel(light), cassettes.length),
        floaters: cassettes,
        place: (f, time, beat) => {
          wheel.position.set(x, 0.03, 0);
          wheel.rotation.z = -beat * 0.9;
          wheel.updateMatrix();
          return tape(f, time).multiply(wheel.matrix);
        },
      });
    }
    const records = scatter(props.records, [40, 90], [40, 120], 0.7);
    this.sets.push({
      mesh: instanced(record(light, meters[1]), records.length),
      floaters: records,
      place: (f, time, beat) => float(f, time, -0.3, -beat * 0.5),
    });
  }

  update(time: number, beat: number): void {
    for (const { mesh, floaters, place } of this.sets) {
      floaters.forEach((f, i) => mesh.setMatrixAt(i, place(f, time, beat)));
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
