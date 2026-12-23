import * as THREE from 'three';
import type { TrackField } from '../../field';
import { add, type Bake, GeoBuilder, mixHex, mul, scaleHex, type SectorBuilder, UP, type V3 } from '../../geometry';
import { PAL } from '../../palette';
import { forwardOf, onRoad, rightOf } from '../../road';
import { BILLBOARD, type SignBuilder } from '../../signs';
import { SEASIDE } from './palette';

function truss(g: GeoBuilder, from: V3, to: V3, width: number, bays: number, side: V3, color: number): void {
  const other = mul(side, width / 2);
  const step = mul(add(to, mul(from, -1)), 1 / bays);
  g.tube(add(from, other), add(to, other), 0.16, 0.16, 4, color);
  g.tube(add(from, mul(other, -1)), add(to, mul(other, -1)), 0.16, 0.16, 4, color);
  for (let i = 0; i < bays; i++) {
    const s = i % 2 ? 1 : -1;
    g.tube(add(add(from, mul(step, i)), mul(other, s)), add(add(from, mul(step, i + 1)), mul(other, -s)), 0.09, 0.09, 3, color);
  }
}

/** Concert rig over the start line: truss towers, speaker stacks, banner and a big star. */
export function buildStageArch(field: TrackField, sectors: SectorBuilder, signs: SignBuilder): void {
  const c = field.track.sampleAt(0);
  const g = sectors.at(0);
  const f = forwardOf(c);
  const r = rightOf(c);
  const half = c.width / 2;
  const top = 11;
  for (const side of [-1, 1]) {
    const foot = onRoad(c, side * (half + 2.2), -0.3);
    for (const z of [-0.8, 0.8]) truss(g, add(foot, mul(f, z)), add(foot, add(mul(f, z), [0, top, 0])), 1.6, 8, r, PAL.steel);
    // Speaker stacks beside each tower.
    for (let k = 0; k < 3; k++) {
      const cab = onRoad(c, side * (half + 4.9), -0.3 + k * 2.3);
      g.box(cab, [2.8, 2.2, 2], PAL.ink, { forward: f, top: PAL.plaza });
      for (const x of [-0.65, 0.65]) {
        for (const z of [-1, 1]) {
          const cone = add(cab, add(mul(r, x), add(mul(f, z * 1.02), [0, 1.1, 0])));
          g.tube(cone, add(cone, mul(f, z * 0.06)), 0.52, 0.52, 8, k % 2 ? PAL.hotPink : PAL.cyan, true);
          g.tube(cone, add(cone, mul(f, z * 0.1)), 0.24, 0.24, 6, PAL.ink, true);
        }
      }
    }
  }
  for (const z of [-0.8, 0.8]) {
    const a = add(onRoad(c, -(half + 3), top - 1), mul(f, z));
    truss(g, a, add(onRoad(c, half + 3, top - 1), mul(f, z)), 1.6, 18, UP, PAL.steel);
  }
  const banner = onRoad(c, 0, top - 1);
  g.box(add(banner, [0, -2, 0]), [15.6, 4.1, 2.1], PAL.hotPink, { forward: f, unlit: true });
  signs.add('GLAMOUR PRIX', add(banner, mul(f, -1.1)), mul(f, -1), 15, 3.75);
  signs.add('LUMIGRAMS', add(banner, mul(f, 1.1)), f, 15, 3.75);
  g.star(add(banner, [0, 4.6, 0]), r, UP, 3.2, 0.7, PAL.yellow);
  g.star(add(banner, [0, 4.6, 0]), r, UP, 3.8, 0.4, PAL.hotPink);
  for (let k = -3; k <= 3; k++) {
    if (!k) continue;
    g.star(add(banner, add(mul(r, k * 2.9), [0, 2.9 - Math.abs(k) * 0.25, 0])), r, UP, 0.7, 0.2, k % 2 ? PAL.cyan : PAL.white);
  }
}

/** The label's hoarding on the outside of the tightest bend in the hill zone, facing cars as they arrive. */
export function buildBillboard(field: TrackField, sectors: SectorBuilder, signs: SignBuilder): void {
  const S = field.track.samples;
  let best = -1;
  field.zones.forEach((z, i) => {
    if (z === 'hill' && (best < 0 || Math.abs(field.curvature[i]) > Math.abs(field.curvature[best]))) best = i;
  });
  if (best < 0) return;
  const apex = S[best];
  const side = field.curvature[best] > 0 ? -1 : 1;
  const entry = field.track.sampleAt(apex.s - 45);
  let base: V3 | null = null;
  // Straight ahead of the entry, just beyond the outside wall.
  for (let out = 9; out < 40 && !base; out += 2) {
    const early = field.track.sampleAt(apex.s - 10);
    const p = onRoad(early, side * (early.width / 2 + out));
    if (field.clearance(p[0], p[2]) > 7) base = p;
  }
  if (!base) return;
  const dx = entry.pos.x - base[0];
  const dz = entry.pos.z - base[2];
  const len = Math.hypot(dx, dz) || 1;
  const facing: V3 = [dx / len, 0, dz / len];
  const across: V3 = [facing[2], 0, -facing[0]];
  const g = sectors.at(apex.s);
  const [w, h] = [21, 7.9];
  const centre = add(base, [0, 11, 0]);
  for (const x of [-0.32, 0.32]) {
    const post = add(base, add(mul(across, x * w), mul(facing, -0.6)));
    g.tube(add(post, [0, -10, 0]), add(post, [0, 7.4, 0]), 0.4, 0.35, 5, PAL.steel);
  }
  g.box(add(centre, add(mul(facing, -0.35), [0, -h / 2 - 0.4, 0])), [w + 0.9, h + 0.8, 0.5], PAL.yellow, { forward: facing, unlit: true });
  signs.add(BILLBOARD, centre, facing, w, h);
}

/** Tunnel mouth name boards. */
export function buildTunnelSigns(field: TrackField, sectors: SectorBuilder, signs: SignBuilder): void {
  const S = field.track.samples;
  S.forEach((c, i) => {
    if (field.zones[i] !== 'tunnel' || field.zones[(i - 1 + S.length) % S.length] === 'tunnel') return;
    const f = forwardOf(c);
    const centre = onRoad(c, 0, 10.6);
    sectors.at(c.s).box(add(centre, [0, -2, 0]), [16.6, 4.2, 0.6], PAL.yellow, { forward: f, unlit: true });
    signs.add('PIER ARCADE', add(centre, mul(f, -0.4)), mul(f, -1), 15.6, 3.9);
  });
}

/** Big wheel standing off the beach end of the lap. Null when there is nowhere to put it. */
export class FerrisWheel {
  readonly group = new THREE.Group();
  private wheel: THREE.Mesh;

  static create(field: TrackField, light: Bake): FerrisWheel | null {
    const at = field.landmark('beach', 0.8);
    if (at === null) return null;
    const c = field.track.samples[at];
    const dir = rightOf(c);
    for (let out = 48; out < 110; out += 8) {
      const x = c.pos.x + dir[0] * field.outerSide * out;
      const z = c.pos.z + dir[2] * field.outerSide * out;
      if (field.clearance(x, z) > 30) return new FerrisWheel([x, field.seaLevel, z], forwardOf(c), light);
    }
    return null;
  }

  private constructor(base: V3, along: V3, light: Bake) {
    const R = 24;
    const hub = R + 9;
    const frame = new GeoBuilder(light);
    frame.box([0, -6, 0], [30, 8, 16], SEASIDE.boards, { top: SEASIDE.boardsAlt });
    for (const z of [-2.4, 2.4]) {
      for (const x of [-10, 10]) frame.tube([x, 1, z * 1.6], [0, hub, z], 0.7, 0.5, 4, PAL.white);
    }
    const w = new GeoBuilder();
    const N = 16;
    const rim = (k: number, r: number, z: number): V3 => {
      const a = (k / N) * Math.PI * 2;
      return [Math.cos(a) * r, Math.sin(a) * r, z];
    };
    for (let k = 0; k < N; k++) {
      const col = [PAL.hotPink, PAL.cyan, PAL.yellow, PAL.violet][k % 4];
      for (const z of [-1.4, 1.4]) {
        w.tube(rim(k, R, z), rim(k + 1, R, z), 0.35, 0.35, 3, col, true);
        w.tube(rim(k, R * 0.55, z), rim(k + 1, R * 0.55, z), 0.22, 0.22, 3, PAL.white, true);
        w.tube([0, 0, z], rim(k, R, z), 0.2, 0.2, 3, mixHex(col, PAL.white, 0.3), true);
      }
      w.tube(rim(k, R + 0.4, -1.5), rim(k, R + 0.4, 1.5), 1.5, 1.5, 6, scaleHex(col, 0.9), true);
    }
    w.star([0, 0, 2], [1, 0, 0], UP, 5, 1, PAL.yellow);
    w.star([0, 0, -2], [1, 0, 0], UP, 5, 1, PAL.yellow);
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true });
    this.wheel = new THREE.Mesh(w.build(), mat);
    this.wheel.position.y = hub;
    this.group.add(new THREE.Mesh(frame.build(), mat), this.wheel);
    this.group.position.set(...base);
    // Turned three-quarters to the road so it reads as a wheel on approach.
    this.group.rotation.y = Math.atan2(along[0], along[2]) + 0.6;
  }

  update(time: number): void {
    this.wheel.rotation.z = time * 0.12;
  }
}
