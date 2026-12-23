import * as THREE from 'three';
import type { TrackSample, ZoneKind } from '../track/types';
import type { TrackField } from './field';
import { add, type Bake, GeoBuilder, mul, rng, type SectorBuilder, UP, type V3 } from './geometry';
import { forwardOf, onRoad, rightOf } from './road';

export interface CrowdLook {
  /** Zones with stands beside the road. */
  zone: ZoneKind;
  /** Front and top of the rows, alternately. */
  risers: readonly [number, number];
  treads: readonly [number, number];
  /** The back of the stand, and the stripes along the top of it. */
  wall: number;
  stripes: readonly [number, number];
  /** Colours of the fans' clothes. */
  shirts: readonly number[];
  /** Multiplies the fans' colours, for the dark. White by day. */
  dim?: number;
  light: (from: V3) => Bake;
}

/** The numbers from 0 to `n`, mixed up: a stride that shares no divisor with `n`, near the golden section of it, lands on each once. */
function spreadOut(n: number): number[] {
  const divisor = (a: number, b: number): number => (b ? divisor(b, a % b) : a);
  let stride = Math.max(1, Math.round(n * 0.618));
  while (divisor(stride, n) > 1) stride++;
  const order = new Array<number>(n);
  for (let k = 0; k < n; k++) order[(k * stride) % n] = k;
  return order;
}

/** Grandstands beside the road, and the fans in them. */
export class Crowd {
  readonly group = new THREE.Group();
  private halves: THREE.InstancedMesh[] = [];

  constructor(field: TrackField, sectors: SectorBuilder, look: CrowdLook) {
    const rand = rng(42);
    const S = field.track.samples;
    const spacing = field.track.sampleSpacing;
    const spots: { p: V3; heading: number }[][] = [[], []];
    const TIERS = 4;
    S.forEach((c, i) => {
      if (field.zones[i] !== look.zone) return;
      const toLine = Math.min(c.s, field.track.length - c.s);
      if (toLine < 9) return;
      for (const side of [-1, 1] as const) {
        const next = S[(i + 1) % S.length];
        const probe = onRoad(c, side * (c.width / 2 + 11));
        if (field.clearance(probe[0], probe[2]) < 9) continue;
        const gap = Math.floor(i / 12) % 4 === 3;
        if (gap) continue;
        const g = sectors.at(c.s);
        const inward = mul(rightOf(c), -side);
        const p = (s: TrackSample, out: number, y: number) => onRoad(s, side * (s.width / 2 + out), y);
        for (let t = 0; t < TIERS; t++) {
          const x = 2.6 + t * 1.7;
          const y = 0.5 + t * 0.95;
          g.quad(p(c, x, y - 1), p(next, x, y - 1), p(next, x, y), p(c, x, y), look.risers[t % 2], inward);
          g.quad(p(c, x, y), p(next, x, y), p(next, x + 1.7, y), p(c, x + 1.7, y), look.treads[t % 2], UP);
          for (let k = 0; k < 2; k++) {
            if (rand() > 0.62) continue;
            const at = add(p(c, x + 0.7 + rand() * 0.4, y), mul(forwardOf(c), (k + rand() * 0.6) * spacing * 0.5));
            spots[Math.floor(rand() * 2)].push({ p: at, heading: Math.atan2(inward[0], inward[2]) });
          }
        }
        const back = 2.6 + TIERS * 1.7;
        g.quad(p(c, back, -4), p(next, back, -4), p(next, back, 5.4), p(c, back, 5.4), look.wall, mul(inward, -1));
        g.quad(p(c, back, 3), p(next, back, 3), p(next, back, 5.4), p(c, back, 5.4), look.stripes[i % 4 < 2 ? 0 : 1], inward);
      }
    });

    const fan = new GeoBuilder(look.light([0, 0.6, 0.8]));
    fan.tube([0, 0, 0], [0, 1.05, 0], 0.22, 0.32, 5, 0xffffff);
    fan.box([0, 1.1, 0], [0.34, 0.36, 0.32], 0xffe0e8);
    fan.box([0, 1.4, -0.04], [0.52, 0.24, 0.46], 0xffffff);
    for (const s of [-1, 1]) fan.tube([s * 0.28, 0.95, 0], [s * 0.42, 1.75, 0.1], 0.08, 0.06, 3, 0xffe0e8);
    const geo = fan.build();
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, color: look.dim ?? 0xffffff });
    const { shirts } = look;
    const dummy = new THREE.Object3D();
    for (const list of spots) {
      if (!list.length) continue;
      const mesh = new THREE.InstancedMesh(geo, mat, list.length);
      // Far apart in the stands and next to each other in the mesh, so that any number of them from the first on fill the stands evenly.
      const seat = spreadOut(list.length);
      list.forEach(({ p, heading }, k) => {
        const i = seat[k];
        dummy.position.set(...p);
        dummy.rotation.y = heading + (rand() - 0.5) * 0.6;
        dummy.scale.setScalar(0.9 + rand() * 0.25);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        mesh.setColorAt(i, new THREE.Color(shirts[Math.floor(rand() * shirts.length)]));
      });
      mesh.computeBoundingSphere();
      mesh.userData.crowd = list.length;
      this.halves.push(mesh);
      this.group.add(mesh);
    }
  }

  /** Two halves of the crowd jump on alternate beats. */
  update(time: number, excitement: number): void {
    this.halves.forEach((m, i) => {
      m.position.y = Math.abs(Math.sin(time * 6.4 + (i * Math.PI) / 2)) * (0.22 + 0.3 * excitement);
    });
  }
}
