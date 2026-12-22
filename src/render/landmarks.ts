import * as THREE from 'three';
import type { TrackSample } from '../track/types';
import type { TrackField } from './field';
import { add, GeoBuilder, mixHex, mul, rng, scaleHex, UP, type SectorBuilder, type V3 } from './geometry';
import { PAL } from './palette';
import { forwardOf, onRoad, rightOf } from './road';
import type { SignBuilder } from './signs';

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

/** Sweeping spotlights above the start line. */
export class StageLights {
  readonly mesh: THREE.InstancedMesh;
  private origins: THREE.Vector3[] = [];
  private dummy = new THREE.Object3D();

  constructor(field: TrackField) {
    const c = field.track.sampleAt(0);
    const colors = [PAL.hotPink, PAL.cyan, PAL.yellow, PAL.violet];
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

/** Grandstands along the stage zone, and the fans in them. */
export class Crowd {
  readonly group = new THREE.Group();
  private halves: THREE.InstancedMesh[] = [];

  constructor(field: TrackField, sectors: SectorBuilder) {
    const rand = rng(42);
    const S = field.track.samples;
    const spacing = field.track.sampleSpacing;
    const spots: { p: V3; heading: number }[][] = [[], []];
    const TIERS = 4;
    S.forEach((c, i) => {
      if (field.zones[i] !== 'stage') return;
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
          const tier = t % 2 ? PAL.violet : PAL.plaza;
          g.quad(p(c, x, y - 1), p(next, x, y - 1), p(next, x, y), p(c, x, y), t % 2 ? PAL.hotPink : PAL.cyan, inward);
          g.quad(p(c, x, y), p(next, x, y), p(next, x + 1.7, y), p(c, x + 1.7, y), tier, UP);
          for (let k = 0; k < 2; k++) {
            if (rand() > 0.62) continue;
            const at = add(p(c, x + 0.7 + rand() * 0.4, y), mul(forwardOf(c), (k + rand() * 0.6) * spacing * 0.5));
            spots[Math.floor(rand() * 2)].push({ p: at, heading: Math.atan2(inward[0], inward[2]) });
          }
        }
        const back = 2.6 + TIERS * 1.7;
        g.quad(p(c, back, -4), p(next, back, -4), p(next, back, 5.4), p(c, back, 5.4), PAL.indigo, mul(inward, -1));
        g.quad(p(c, back, 3), p(next, back, 3), p(next, back, 5.4), p(c, back, 5.4), i % 4 < 2 ? PAL.violet : PAL.indigo, inward);
      }
    });

    const fan = new GeoBuilder([0, 0.6, 0.8]);
    fan.tube([0, 0, 0], [0, 1.05, 0], 0.22, 0.32, 5, 0xffffff);
    fan.box([0, 1.1, 0], [0.34, 0.36, 0.32], 0xffe0e8);
    fan.box([0, 1.4, -0.04], [0.52, 0.24, 0.46], 0xffffff);
    for (const s of [-1, 1]) fan.tube([s * 0.28, 0.95, 0], [s * 0.42, 1.75, 0.1], 0.08, 0.06, 3, 0xffe0e8);
    const geo = fan.build();
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true });
    const shirts = [PAL.pink, PAL.cyan, PAL.yellow, PAL.violet, PAL.mint, PAL.orange, PAL.white];
    const dummy = new THREE.Object3D();
    for (const list of spots) {
      if (!list.length) continue;
      const mesh = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach(({ p, heading }, i) => {
        dummy.position.set(...p);
        dummy.rotation.y = heading + (rand() - 0.5) * 0.6;
        dummy.scale.setScalar(0.9 + rand() * 0.25);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        mesh.setColorAt(i, new THREE.Color(shirts[Math.floor(rand() * shirts.length)]));
      });
      mesh.computeBoundingSphere();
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

/** A checkpoint arch projected across the road by SYNTHIA. Flares when the car goes through. */
export class HoloGate {
  readonly mesh: THREE.Mesh;
  private uniforms;

  constructor(c: TrackSample) {
    const g = new GeoBuilder();
    const half = c.width / 2;
    const outline: [number, number][] = [[-half, 0], [-half, 4.6], [-half * 0.62, 6.5], [half * 0.62, 6.5], [half, 4.6], [half, 0]];
    const r = rightOf(c);
    const back = mul(forwardOf(c), -1);
    const p = (x: number, y: number, k = 1): V3 => onRoad(c, x * k, y);
    // Frame bright, curtain dim: the shader reads brightness from the vertex colour.
    for (let i = 0; i < outline.length - 1; i++) {
      const [a, b] = [outline[i], outline[i + 1]];
      const shrink = 0.9;
      const inY = (y: number) => (y > 5 ? y - 0.8 : y);
      g.quad(p(a[0], a[1]), p(b[0], b[1]), p(b[0], inY(b[1]), shrink), p(a[0], inY(a[1]), shrink), 0xffffff, back);
    }
    g.quad(p(-half, 0), p(half, 0), p(half, 4.6), p(-half, 4.6), 0x1c1c1c, back);
    g.quad(p(-half, 4.6), p(half, 4.6), p(half * 0.62, 6.5), p(-half * 0.62, 6.5), 0x1c1c1c, back);
    for (const x of [-0.42, 0, 0.42]) g.star(onRoad(c, x * half, 7.7 + (x ? 0 : 0.4)), r, UP, x ? 0.8 : 1.35, 0.25, 0xffffff);

    this.uniforms = {
      time: { value: 0 },
      flash: { value: 0 },
      cA: { value: new THREE.Color(PAL.cyan) },
      cB: { value: new THREE.Color(PAL.hotPink) },
    };
    this.mesh = new THREE.Mesh(
      g.build(),
      new THREE.ShaderMaterial({
        uniforms: this.uniforms,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        vertexShader: `
          varying float vLevel;
          varying vec3 vWorld;
          void main() {
            vLevel = color.r;
            vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
            gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
          }`,
        fragmentShader: `
          varying float vLevel;
          varying vec3 vWorld;
          uniform float time, flash;
          uniform vec3 cA, cB;
          void main() {
            float scan = step(0.4, fract(vWorld.y * 1.7 - time * 1.4));
            float shimmer = 0.85 + 0.15 * sin(time * 23.0);
            float level = mix(vLevel * (0.55 + 0.9 * scan), vLevel, step(0.5, vLevel) * 0.6) * shimmer;
            vec3 c = mix(cA, cB, flash);
            gl_FragColor = vec4(c * level * (0.8 + flash * 2.0), 1.0);
          }`,
      }),
    );
  }

  hit(): void {
    this.uniforms.flash.value = 1;
  }

  update(time: number, dt: number): void {
    this.uniforms.time.value = time;
    this.uniforms.flash.value *= Math.exp(-3 * dt);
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
  signs.add('billboard', centre, facing, w, h);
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

  static create(field: TrackField, sun: V3): FerrisWheel | null {
    const S = field.track.samples;
    const beach = field.zones.map((z, i) => (z === 'beach' ? i : -1)).filter((i) => i >= 0);
    if (!beach.length) return null;
    const c = S[beach[Math.floor(beach.length * 0.8)]];
    const dir = rightOf(c);
    for (let out = 48; out < 110; out += 8) {
      const x = c.pos.x + dir[0] * field.outerSide * out;
      const z = c.pos.z + dir[2] * field.outerSide * out;
      if (field.clearance(x, z) > 30) return new FerrisWheel([x, field.seaLevel, z], forwardOf(c), sun);
    }
    return null;
  }

  private constructor(base: V3, along: V3, sun: V3) {
    const R = 24;
    const hub = R + 9;
    const frame = new GeoBuilder(sun);
    frame.box([0, -6, 0], [30, 8, 16], PAL.boards, { top: PAL.boardsAlt });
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
