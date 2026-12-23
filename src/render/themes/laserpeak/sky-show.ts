import * as THREE from 'three';
import type { TrackField } from '../../field';
import { GeoBuilder, mul, rng, type V3 } from '../../geometry';
import { PAL } from '../../palette';
import type { Steps } from '../../steps';
import type { Hour } from './palette';

/** Drawn straight after the sky and before everything else, so it is behind the lot. */
const BACKDROP = { depthTest: false, depthWrite: false, fog: false } as const;

/** Curtains of light overhead and the snowy peaks all round. Goes where the camera goes. */
export class NorthernSky {
  readonly group = new THREE.Group();
  private time = { value: 0 };

  constructor({ aurora, peaks }: Hour, moon: V3) {
    this.group.add(this.curtains(aurora), this.peaks(peaks, moon));
    for (const o of this.group.children) o.frustumCulled = false;
  }

  private curtains({ low, high, strength }: Hour['aurora']): THREE.Mesh {
    const pos: number[] = [];
    /** Along the curtain, up it, and how bright it is there: it thins out towards its ends. */
    const place: number[] = [];
    // Each wanders across the sky: where it starts, how far round it goes, how high its foot is and how tall it stands.
    for (const [from, sweep, foot, tall] of [[-0.9, 2.3, 230, 430], [1.7, 1.9, 300, 380], [3.6, 1.5, 210, 340]]) {
      const steps = 36;
      const at = (i: number): [number, number] => {
        const a = from + (i / steps) * sweep;
        const r = 900 + 130 * Math.sin(a * 5 + from) + 60 * Math.sin(a * 11);
        return [Math.sin(a) * r, Math.cos(a) * r];
      };
      for (let i = 0; i < steps; i++) {
        const [x0, z0, x1, z1] = [...at(i), ...at(i + 1)];
        const [u0, u1] = [i / steps, (i + 1) / steps];
        const rise = (u: number) => foot + 50 * Math.sin(u * 7 + from);
        const quad = [[x0, rise(u0), z0, u0, 0], [x1, rise(u1), z1, u1, 0], [x1, rise(u1) + tall, z1, u1, 1], [x0, rise(u0) + tall, z0, u0, 1]];
        for (const k of [0, 1, 2, 0, 2, 3]) {
          pos.push(...quad[k].slice(0, 3));
          place.push(quad[k][3] + from, quad[k][4], Math.min(1, 5 * quad[k][3], 5 * (1 - quad[k][3])));
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    geo.setAttribute('place', new THREE.BufferAttribute(new Float32Array(place), 3));
    const mesh = new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({
        ...BACKDROP,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: { time: this.time, low: { value: new THREE.Color(low) }, high: { value: new THREE.Color(high) }, strength: { value: strength } },
        vertexShader: `
          attribute vec3 place;
          varying vec3 vPlace;
          void main() {
            vPlace = place;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: `
          varying vec3 vPlace;
          uniform float time, strength;
          uniform vec3 low, high;
          void main() {
            float fold = 0.5 + 0.5 * sin(vPlace.x * 21.0 + time * 0.22 + 2.0 * sin(vPlace.x * 6.0 - time * 0.13));
            float ray = 0.6 + 0.4 * sin(vPlace.x * 170.0 + 6.0 * sin(vPlace.x * 13.0 + time * 0.3));
            float ends = smoothstep(0.0, 0.05, vPlace.y) * pow(1.0 - vPlace.y, 1.6);
            // In steps, like the sky behind it.
            float level = floor(fold * ray * ends * vPlace.z * 9.0 + 0.5) / 9.0;
            gl_FragColor = vec4(mix(low, high, smoothstep(0.05, 0.65, vPlace.y)) * level * strength, 1.0);
          }`,
      }),
    );
    mesh.renderOrder = -9.5;
    return mesh;
  }

  private peaks({ lit, dark, snow, snowDark }: Hour['peaks'], moon: V3): THREE.Mesh {
    const g = new GeoBuilder();
    const rand = rng(8848);
    const moonAz = Math.atan2(moon[0], moon[2]);
    const at = (az: number, y: number, r = 1250): V3 => [Math.sin(az) * r, y, Math.cos(az) * r];
    const N = 34;
    for (const [row, size] of [[0, 1], [1, 0.62]]) {
      for (let i = 0; i < N; i++) {
        const az = moonAz + ((i + row * 0.5 + (rand() - 0.5) * 0.5) / N) * Math.PI * 2;
        const off = Math.abs(Math.atan2(Math.sin(az - moonAz), Math.cos(az - moonAz)));
        // Low under the moon, so that it hangs over the lake.
        const height = size * (90 + rand() * 190) * (off < 0.6 ? 0.3 : 1);
        const half = (0.11 + rand() * 0.07) * (0.6 + 0.4 * size);
        const [top, left, right] = [at(az, height), at(az - half, -90), at(az + half, -90)];
        const ridge = at(az + (rand() - 0.5) * half * 0.6, -90);
        // The side towards the moon is the bright one.
        const moonward = Math.sin(moonAz - az) > 0;
        g.tri(top, left, ridge, moonward ? dark : lit, true);
        g.tri(top, ridge, right, moonward ? lit : dark, true);
        const down = (foot: V3, t: number): V3 => [top[0] + (foot[0] - top[0]) * t, top[1] + (foot[1] - top[1]) * t, top[2] + (foot[2] - top[2]) * t];
        const [a, b, c] = [down(left, 0.42), down(ridge, 0.3 + rand() * 0.2), down(right, 0.42)];
        const [ab, bc] = [down(left, 0.24), down(right, 0.24)];
        g.tri(top, ab, b, moonward ? snowDark : snow, true);
        g.tri(ab, a, down(ridge, 0.24), moonward ? snowDark : snow, true);
        g.tri(top, b, bc, moonward ? snow : snowDark, true);
        g.tri(bc, down(ridge, 0.24), c, moonward ? snow : snowDark, true);
      }
    }
    const mesh = new THREE.Mesh(g.build(), new THREE.MeshBasicMaterial({ ...BACKDROP, vertexColors: true, side: THREE.DoubleSide }));
    mesh.renderOrder = -8;
    return mesh;
  }

  update(time: number, camera: THREE.Camera): void {
    this.time.value = time;
    this.group.position.copy(camera.position);
  }
}

const FANS = [PAL.hotPink, PAL.mint, PAL.cyan, PAL.violet, PAL.yellow, PAL.hotPink];
const BEAMS = 9;
const REACH = 1100;

/** Fans of laser light from the observatory, sweeping over the whole mountain. */
export class LaserShow {
  readonly mesh: THREE.InstancedMesh;
  private dummy = new THREE.Object3D();

  constructor(private from: V3) {
    const g = new GeoBuilder();
    const spread = 0.62;
    const dir = (t: number): V3 => [Math.sin((t - 0.5) * 2 * spread), Math.cos((t - 0.5) * 2 * spread), 0];
    for (let i = 0; i < BEAMS; i++) {
      const d = dir(i / (BEAMS - 1));
      g.tube(mul(d, 6), mul(d, REACH), 0.35, 3.4, 3, 0xffffff);
      // The haze between two beams.
      if (i) g.tri([0, 0, 0], mul(dir((i - 1) / (BEAMS - 1)), REACH * 0.8), mul(d, REACH * 0.8), 0x202020);
    }
    const mat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      fog: false,
    });
    this.mesh = new THREE.InstancedMesh(g.build(), mat, FANS.length);
    this.mesh.frustumCulled = false;
    FANS.forEach((tone, i) => this.mesh.setColorAt(i, new THREE.Color(tone)));
  }

  /** `excitement` opens the fans right out. */
  update(time: number, excitement: number): void {
    FANS.forEach((_, i) => {
      const turn = (i / FANS.length) * Math.PI * 2;
      const open = 0.75 + 0.35 * Math.sin(time * 0.5 + i * 2.1) + 0.25 * excitement;
      this.dummy.position.set(...this.from);
      this.dummy.rotation.set(0.72 + 0.26 * Math.sin(time * 0.37 + i * 1.3), turn + time * 0.11 * (i % 2 ? 1 : -1), 0, 'YXZ');
      this.dummy.scale.set(open, 1, 1);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** The towns on the plain, a long way down: strings of lights along streets, out beyond the edge of the land. */
export function* valleyLights(field: TrackField, middle: V3, level: number): Steps<THREE.Points> {
  const rand = rng(1500);
  const tones = [0xffd890, 0xffd890, 0xffb45c, 0xff8fd0, 0x7ff0ff, 0xfff4e0].map((hex) => new THREE.Color(hex));
  const pos: number[] = [];
  const col: number[] = [];
  const put = (x: number, z: number) => {
    const { y, distance } = field.ground(x, z);
    if (distance < 230 || y > -9) return;
    pos.push(x, Math.max(y, level) + 3, z);
    const tone = tones[Math.floor(rand() * tones.length)];
    col.push(tone.r, tone.g, tone.b);
  };
  for (let town = 0; town < 40; town++) {
    if (town % 8 === 0) yield;
    const a = rand() * Math.PI * 2;
    const r = 750 + rand() * 850;
    const [cx, cz] = [middle[0] + Math.sin(a) * r, middle[2] + Math.cos(a) * r];
    const grain = rand() * Math.PI;
    for (let street = 0; street < 6; street++) {
      const turn = grain + (street % 2) * (Math.PI / 2);
      const [dx, dz] = [Math.sin(turn), Math.cos(turn)];
      const aside = (rand() - 0.5) * 150;
      const lamps = 6 + Math.floor(rand() * 9);
      for (let i = 0; i < lamps; i++) {
        const along = (i - lamps / 2) * 17;
        put(cx + dx * along + dz * aside, cz + dz * along - dx * aside);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3));
  return new THREE.Points(geo, new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, fog: false }));
}
