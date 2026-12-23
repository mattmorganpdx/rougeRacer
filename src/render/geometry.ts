import * as THREE from 'three';
import type { Steps } from './steps';

export type V3 = readonly [number, number, number];

export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const norm = (a: V3): V3 => mul(a, 1 / (Math.hypot(a[0], a[1], a[2]) || 1));
export const UP: V3 = [0, 1, 0];

/** Multiply an 0xrrggbb colour by k, clamping each channel. */
export function scaleHex(hex: number, k: number): number {
  const ch = (shift: number) => Math.max(0, Math.min(255, Math.round(((hex >> shift) & 255) * k)));
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

export function mixHex(a: number, b: number, t: number): number {
  const ch = (shift: number) => Math.round(((a >> shift) & 255) * (1 - t) + ((b >> shift) & 255) * t);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

/** Deterministic 0..1 stream so the scenery is identical on every load. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface BoxOptions {
  /** Unit horizontal direction of the box's depth axis. Default +z. */
  forward?: V3;
  /** Colour of the top face; defaults to the side colour. */
  top?: number;
  unlit?: boolean;
}

/** Light on static scenery. The strengths are per channel, as multiples of the colour of whatever it falls on. */
export interface Bake {
  /** Unit direction towards the sun or moon. */
  from: V3;
  /** From all round. */
  ambient: V3;
  /** From the sky: in full on a surface facing up, not at all on one facing down. */
  sky: V3;
  /** Head on from `from`. */
  direct: V3;
}

/** Violet bounce from below, neutral from above, warm key from a low sun. */
export const sunset = (from: V3): Bake => ({ from, ambient: [0.5, 0.46, 0.66], sky: [0.24, 0.28, 0.24], direct: [0.62, 0.42, 0.22] });

/** Triangles there is room for at first, in a single thing and in a sector of the lap. */
const ROOM = { thing: 256, sector: 16_384 };

/**
 * Accumulates flat-coloured triangles. The light is baked into the vertex colours, so all
 * static scenery shares one unlit material and merges into a handful of draw calls.
 */
export class GeoBuilder {
  /** Nine numbers a triangle, with room to spare: `size` of them are in use. */
  private pos: Float32Array;
  private col: Uint8Array;
  private size = 0;

  /** Without a `light`, colours are written as given. `room` is how many triangles to expect; there can be more. */
  constructor(
    private light?: Bake,
    room = ROOM.thing,
  ) {
    this.pos = new Float32Array(room * 9);
    this.col = new Uint8Array(room * 9);
  }

  get triangles(): number {
    return this.size / 9;
  }

  private grow(): void {
    const { pos, col } = this;
    this.pos = new Float32Array(pos.length * 2);
    this.pos.set(pos);
    this.col = new Uint8Array(col.length * 2);
    this.col.set(col);
  }

  tri(a: V3, b: V3, c: V3, color: number, unlit = false): void {
    if (this.size + 9 > this.pos.length) this.grow();
    let red = (color >> 16) & 255;
    let green = (color >> 8) & 255;
    let blue = color & 255;
    if (this.light && !unlit) {
      const { from, ambient, sky, direct } = this.light;
      const [ux, uy, uz, vx, vy, vz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2], c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const [x, y, z] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
      const k = 1 / (Math.hypot(x, y, z) || 1);
      const d = Math.max(0, x * k * from[0] + y * k * from[1] + z * k * from[2]);
      const up = 0.5 + 0.5 * (y * k);
      red = Math.min(255, red * (ambient[0] + sky[0] * up + direct[0] * d));
      green = Math.min(255, green * (ambient[1] + sky[1] * up + direct[1] * d));
      blue = Math.min(255, blue * (ambient[2] + sky[2] * up + direct[2] * d));
    }
    const { pos, col, size: o } = this;
    for (let i = 0; i < 3; i++) {
      pos[o + i] = a[i];
      pos[o + 3 + i] = b[i];
      pos[o + 6 + i] = c[i];
      col[o + i * 3] = red;
      col[o + i * 3 + 1] = green;
      col[o + i * 3 + 2] = blue;
    }
    this.size += 9;
  }

  /** Corners in order round the quad. With `face`, the winding is flipped if needed so it faces that way. */
  quad(a: V3, b: V3, c: V3, d: V3, color: number, face?: V3, unlit = false): void {
    if (face && dot(cross(sub(b, a), sub(c, a)), face) < 0) {
      this.tri(a, d, c, color, unlit);
      this.tri(a, c, b, color, unlit);
    } else {
      this.tri(a, b, c, color, unlit);
      this.tri(a, c, d, color, unlit);
    }
  }

  /** Box of size [width, height, depth] standing on `base` (centre of its bottom face). */
  box(base: V3, size: V3, color: number, opts: BoxOptions = {}): void {
    const f = opts.forward ?? [0, 0, 1];
    const r: V3 = [f[2], 0, -f[0]];
    const [w, h, d] = size;
    const p = (x: number, y: number, z: number): V3 => [
      base[0] + r[0] * x * w + f[0] * z * d,
      base[1] + y * h,
      base[2] + r[2] * x * w + f[2] * z * d,
    ];
    const u = opts.unlit;
    const nr = mul(r, -1);
    const nf = mul(f, -1);
    this.quad(p(-0.5, 0, 0.5), p(0.5, 0, 0.5), p(0.5, 1, 0.5), p(-0.5, 1, 0.5), color, f, u);
    this.quad(p(-0.5, 0, -0.5), p(0.5, 0, -0.5), p(0.5, 1, -0.5), p(-0.5, 1, -0.5), color, nf, u);
    this.quad(p(0.5, 0, -0.5), p(0.5, 0, 0.5), p(0.5, 1, 0.5), p(0.5, 1, -0.5), color, r, u);
    this.quad(p(-0.5, 0, -0.5), p(-0.5, 0, 0.5), p(-0.5, 1, 0.5), p(-0.5, 1, -0.5), color, nr, u);
    this.quad(p(-0.5, 1, -0.5), p(0.5, 1, -0.5), p(0.5, 1, 0.5), p(-0.5, 1, 0.5), opts.top ?? color, UP, u);
    this.quad(p(-0.5, 0, -0.5), p(0.5, 0, -0.5), p(0.5, 0, 0.5), p(-0.5, 0, 0.5), color, [0, -1, 0], u);
  }

  /** Tapered prism between two points; `r1` = 0 makes a cone. */
  tube(from: V3, to: V3, r0: number, r1: number, sides: number, color: number, unlit = false): void {
    const axis = norm(sub(to, from));
    const ref: V3 = Math.abs(axis[1]) > 0.9 ? [1, 0, 0] : UP;
    const u = norm(cross(axis, ref));
    const v = cross(axis, u);
    const ring = (c: V3, r: number, i: number): V3 => {
      const a = (i / sides) * Math.PI * 2;
      return add(c, add(mul(u, Math.cos(a) * r), mul(v, Math.sin(a) * r)));
    };
    for (let i = 0; i < sides; i++) {
      const a = (( i + 0.5) / sides) * Math.PI * 2;
      const out = add(mul(u, Math.cos(a)), mul(v, Math.sin(a)));
      const [a0, a1, b0, b1] = [ring(from, r0, i), ring(from, r0, i + 1), ring(to, r1, i), ring(to, r1, i + 1)];
      if (r1 > 0) this.quad(a0, a1, b1, b0, color, out, unlit);
      else if (dot(cross(sub(a1, a0), sub(to, a0)), out) >= 0) this.tri(a0, a1, to, color, unlit);
      else this.tri(a1, a0, to, color, unlit);
      if (r1 > 0) {
        if (dot(cross(sub(b1, to), sub(b0, to)), axis) >= 0) this.tri(to, b1, b0, color, unlit);
        else this.tri(to, b0, b1, color, unlit);
      }
    }
  }

  /** Solid five-pointed star in the plane of `right`/`up`, visible from both sides. */
  star(centre: V3, right: V3, up: V3, radius: number, depth: number, color: number, unlit = true): void {
    const n = norm(cross(right, up));
    const at = (i: number): V3 => {
      const a = (i / 10) * Math.PI * 2;
      const r = i % 2 ? radius * 0.45 : radius;
      return add(centre, add(mul(right, Math.sin(a) * r), mul(up, Math.cos(a) * r)));
    };
    const front = add(centre, mul(n, depth));
    const back = add(centre, mul(n, -depth));
    for (let i = 0; i < 10; i++) {
      const facet = scaleHex(color, i % 2 ? 0.82 : 1);
      this.tri(front, at(i + 1), at(i), facet, unlit);
      this.tri(back, at(i), at(i + 1), facet, unlit);
    }
  }

  /** With the triangles of `more`, if given, after its own. */
  build(more?: GeoBuilder): THREE.BufferGeometry {
    const geo = new THREE.BufferGeometry();
    const total = this.size + (more?.size ?? 0);
    const pos = this.pos.slice(0, total);
    const col = this.col.slice(0, total);
    geo.setAttribute('position', new THREE.BufferAttribute(more ? joined(pos, this.size, more.pos, total) : pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(more ? joined(col, this.size, more.col, total) : col, 3, true));
    geo.computeBoundingSphere();
    return geo;
  }
}

/** The first `size` of `own`, then as many of `more` as make `total`. */
function joined<A extends Float32Array | Uint8Array>(own: A, size: number, more: A, total: number): A {
  const all = (own.length === total ? own : new (own.constructor as new (length: number) => A)(total)) as A;
  if (all !== own) all.set(own.subarray(0, size));
  all.set(more.subarray(0, total - size), size);
  return all;
}

/**
 * Splits static geometry by lap position so off-screen sections are frustum-culled. What is only there to fill the place out goes in
 * `extra`: it ends up at the back of the same mesh, where it can be left undrawn (`World.dress`).
 */
export class SectorBuilder {
  private sectors: GeoBuilder[];
  private extras: GeoBuilder[];

  constructor(
    private length: number,
    count: number,
    light: Bake,
  ) {
    this.sectors = Array.from({ length: count }, () => new GeoBuilder(light, ROOM.sector));
    this.extras = Array.from({ length: count }, () => new GeoBuilder(light));
  }

  at(s: number): GeoBuilder {
    return this.sectors[this.index(s)];
  }

  extra(s: number): GeoBuilder {
    return this.extras[this.index(s)];
  }

  private index(s: number): number {
    const u = (((s / this.length) % 1) + 1) % 1;
    return Math.min(this.sectors.length - 1, Math.floor(u * this.sectors.length));
  }

  *build(material: THREE.Material): Steps<THREE.Group> {
    const group = new THREE.Group();
    for (const [i, b] of this.sectors.entries()) {
      const extra = this.extras[i];
      if (b.triangles || extra.triangles) {
        const mesh = new THREE.Mesh(b.build(extra), material);
        mesh.userData.plain = b.triangles * 3;
        group.add(mesh);
      }
      yield;
    }
    return group;
  }
}
