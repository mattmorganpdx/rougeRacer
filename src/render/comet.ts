import * as THREE from 'three';
import { GeoBuilder, scaleHex, UP, type V3 } from './geometry';
import { PAL } from './palette';

const WHEEL_RADIUS = 0.35;
const FRONT_AXLE = 1.38;
const REAR_AXLE = -1.36;

export interface CometPose {
  /** Metres rolled since the last frame. */
  travel: number;
  /** Visual front-wheel angle, radians, positive left. */
  steer: number;
  /** Body lean, radians, positive lifts the left side. */
  roll: number;
  /** Nose dive, radians, positive drops the nose. */
  pitch: number;
  /** Extra body yaw on top of the heading, radians, positive left. */
  yaw: number;
  braking: boolean;
  showtime: number;
}

/** A body cross-section: half-width and height at sill, beltline and deck. */
type Section = [z: number, sillW: number, sillY: number, beltW: number, beltY: number, deckW: number, deckY: number];

const BODY: Section[] = [
  [2.28, 0.66, 0.26, 0.74, 0.34, 0.66, 0.4],
  [2.05, 0.82, 0.19, 0.9, 0.38, 0.78, 0.47],
  [1.2, 0.88, 0.18, 0.96, 0.5, 0.84, 0.64],
  [0.6, 0.88, 0.18, 0.95, 0.56, 0.84, 0.77],
  [-0.6, 0.88, 0.18, 0.95, 0.6, 0.86, 0.84],
  [-1.5, 0.88, 0.24, 0.98, 0.64, 0.92, 0.9],
  [-1.95, 0.84, 0.36, 0.98, 0.68, 0.92, 0.93],
  [-2.08, 0.8, 0.44, 0.95, 0.67, 0.89, 0.89],
];

const CABIN: [z: number, baseW: number, baseY: number, roofW: number, roofY: number][] = [
  [0.72, 0.76, 0.74, 0.7, 0.76],
  [-0.12, 0.82, 0.8, 0.58, 1.21],
  [-0.85, 0.84, 0.84, 0.57, 1.2],
  [-1.72, 0.8, 0.9, 0.7, 0.94],
];

export interface CometColors {
  body: number;
  /** Stripes and spoiler edge. */
  accent: number;
}

/** The same colour, more saturated: turns the Comet's pink into its hot pink trim. */
function deepen(hex: number): number {
  const ch = (shift: number) => {
    const c = (hex >> shift) & 255;
    return Math.max(0, Math.round(c - (255 - c) / 6));
  };
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

function bodyGeometry({ body, accent }: CometColors): THREE.BufferGeometry {
  const trim = deepen(body);
  const g = new GeoBuilder();
  const ring = ([z, sw, sy, bw, by, dw, dy]: Section): V3[] => [
    [sw, sy, z], [bw, by, z], [dw, dy, z], [-dw, dy, z], [-bw, by, z], [-sw, sy, z],
  ];
  const faces: V3[] = [[1, -0.3, 0], [1, 0.6, 0], UP, [-1, 0.6, 0], [-1, -0.3, 0]];
  const lower = scaleHex(trim, 0.78);
  const paint = [lower, body, body, body, lower];
  for (let i = 0; i < BODY.length - 1; i++) {
    const [a, b] = [ring(BODY[i]), ring(BODY[i + 1])];
    for (let k = 0; k < 5; k++) g.quad(a[k], a[k + 1], b[k + 1], b[k], paint[k], faces[k]);
    // Two-tone speed stripe along the beltline.
    for (const k of [1, 4]) {
      const out = k === 1 ? 0.012 : -0.012;
      const p = (q: V3, dy: number): V3 => [q[0] + out, q[1] + dy, q[2]];
      g.quad(p(a[k], -0.07), p(a[k], 0), p(b[k], 0), p(b[k], -0.07), accent, [out, 0, 0]);
      g.quad(p(a[k], -0.12), p(a[k], -0.07), p(b[k], -0.07), p(b[k], -0.12), PAL.yellow, [out, 0, 0]);
    }
  }
  const nose = ring(BODY[0]);
  g.quad(nose[0], nose[1], nose[4], nose[5], PAL.ink, [0, 0, 1]);
  g.quad(nose[1], nose[2], nose[3], nose[4], PAL.white, [0, 0, 1]);
  const tail = ring(BODY[BODY.length - 1]);
  g.quad(tail[0], tail[1], tail[4], tail[5], lower, [0, 0, -1]);
  g.quad(tail[1], tail[2], tail[3], tail[4], PAL.ink, [0, 0, -1]);

  // Cabin: dark glass with a painted roof panel and louvres down the fastback.
  const glass = 0x2a1f66;
  for (let i = 0; i < CABIN.length - 1; i++) {
    const [z0, bw0, by0, rw0, ry0] = CABIN[i];
    const [z1, bw1, by1, rw1, ry1] = CABIN[i + 1];
    for (const s of [-1, 1]) {
      g.quad([s * bw0, by0, z0], [s * rw0, ry0, z0], [s * rw1, ry1, z1], [s * bw1, by1, z1], i === 1 ? glass : body, [s, 0.4, 0]);
    }
    g.quad([rw0, ry0, z0], [-rw0, ry0, z0], [-rw1, ry1, z1], [rw1, ry1, z1], i === 1 ? body : glass, UP);
  }
  // Windscreen glint.
  g.quad([0.45, 0.93, 0.43], [0.25, 0.93, 0.43], [0.02, 1.13, 0.05], [0.2, 1.13, 0.05], 0x7fd8ff, [0, 1, 1], true);
  for (let i = 0; i < 4; i++) {
    const t = (i + 0.7) / 4.4;
    const z = -0.85 - t * 0.9;
    g.box([0, 1.2 - t * 0.27, z], [1.12 + t * 0.2, 0.05, 0.1], body);
  }

  // Bonnet star, lying on the slope between the nose and the cowl.
  const slope: V3 = [0, 0.13 / 0.6 / Math.hypot(1, 0.13 / 0.6), -1 / Math.hypot(1, 0.13 / 0.6)];
  g.star([0, 0.655, 1.2], [1, 0, 0], slope, 0.42, 0.045, PAL.yellow, false);

  // Pop-up headlights, always up.
  for (const s of [-1, 1]) {
    g.box([s * 0.55, 0.48, 1.62], [0.42, 0.3, 0.26], body);
    g.box([s * 0.55, 0.53, 1.75], [0.34, 0.2, 0.03], 0xfffbd0, { unlit: true });
    g.box([s * 0.97, 0.78, 0.38], [0.16, 0.13, 0.2], trim);
    g.tube([s * 0.4, 0.42, -1.9], [s * 0.4, 0.42, -2.2], 0.08, 0.08, 6, PAL.steel);
  }

  // Rear bumper with the same two-tone stripe, and a plate.
  g.box([0, 0.5, -2.1], [1.8, 0.05, 0.03], accent, { unlit: true });
  g.box([0, 0.45, -2.1], [1.76, 0.05, 0.03], PAL.yellow, { unlit: true });
  g.box([0, 0.55, -2.11], [0.4, 0.12, 0.03], PAL.white, { unlit: true });

  // Tail spoiler.
  for (const s of [-1, 1]) g.box([s * 0.72, 0.88, -1.86], [0.08, 0.27, 0.3], trim);
  g.box([0, 1.13, -1.92], [1.86, 0.07, 0.42], body, { top: trim });
  g.box([0, 1.135, -2.14], [1.86, 0.06, 0.03], accent);

  // Wheel arches.
  for (const z of [FRONT_AXLE, REAR_AXLE]) {
    for (const s of [-1, 1]) g.tube([s * 0.9, 0.38, z], [s * (z > 0 ? 0.975 : 1.0), 0.38, z], 0.45, 0.45, 8, PAL.ink);
  }
  return g.build();
}

function lampGeometry(): THREE.BufferGeometry {
  const g = new GeoBuilder();
  for (const s of [-1, 1]) g.box([s * 0.56, 0.715, -2.1], [0.58, 0.14, 0.04], 0xffffff, { unlit: true });
  g.star([0, 0.785, -2.11], [1, 0, 0], UP, 0.13, 0.03, 0xffffff);
  return g.build();
}

function wheelGeometry(): THREE.BufferGeometry {
  const g = new GeoBuilder();
  g.tube([-0.16, 0, 0], [0.16, 0, 0], WHEEL_RADIUS, WHEEL_RADIUS, 10, 0x1c1230);
  for (const s of [-1, 1]) {
    g.tube([s * 0.15, 0, 0], [s * 0.17, 0, 0], WHEEL_RADIUS * 0.72, WHEEL_RADIUS * 0.72, 10, PAL.violet);
    g.star([s * 0.175, 0, 0], [0, 0, 1], UP, WHEEL_RADIUS * 0.66, 0.02, PAL.yellow, false);
  }
  return g.build();
}

/** Underglow: bright under the sills, fading to nothing at the rim. */
function glowGeometry(): THREE.BufferGeometry {
  const N = 16;
  const pos = [0, 0.05, 0];
  const col = [1, 1, 1];
  const index: number[] = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    pos.push(Math.cos(a) * 1.9, 0.05, Math.sin(a) * 3.1);
    col.push(0, 0, 0);
    index.push(0, ((i + 1) % N) + 1, i + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(index);
  return geo;
}

/** Glim's car, which everyone drives until M3. The root sits on the road at the car's position; the body rolls and yaws above the wheels. */
export class Comet {
  readonly root = new THREE.Group();
  private chassis = new THREE.Group();
  private body = new THREE.Group();
  private front: THREE.Group[] = [];
  private wheels: THREE.Mesh[] = [];
  private lamps: THREE.MeshBasicMaterial;
  private glow: THREE.MeshBasicMaterial;
  private spin = 0;

  constructor(private colors: CometColors) {
    const paint = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    this.lamps = new THREE.MeshBasicMaterial({ vertexColors: true });
    this.body.add(new THREE.Mesh(bodyGeometry(colors), paint), new THREE.Mesh(lampGeometry(), this.lamps));

    const wheel = wheelGeometry();
    for (const z of [FRONT_AXLE, REAR_AXLE]) {
      for (const s of [-1, 1]) {
        const hub = new THREE.Group();
        hub.position.set(s * (z > 0 ? 0.88 : 0.95), WHEEL_RADIUS, z);
        const mesh = new THREE.Mesh(wheel, paint);
        hub.add(mesh);
        this.wheels.push(mesh);
        if (z === FRONT_AXLE) this.front.push(hub);
        this.chassis.add(hub);
      }
    }
    this.chassis.add(this.body);

    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 4.3).rotateX(-Math.PI / 2).translate(0, 0.03, 0),
      new THREE.MeshBasicMaterial({ color: PAL.ink, transparent: true, opacity: 0.55, depthWrite: false }),
    );
    this.glow = new THREE.MeshBasicMaterial({
      color: deepen(colors.body),
      vertexColors: true,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const glow = new THREE.Mesh(glowGeometry(), this.glow);
    this.chassis.add(shadow, glow);
    this.root.add(this.chassis);
  }

  update(pose: CometPose, time: number): void {
    this.chassis.rotation.y = pose.yaw;
    this.body.rotation.set(pose.pitch, 0, pose.roll);
    this.spin = (this.spin + pose.travel / WHEEL_RADIUS) % (Math.PI * 2);
    for (const w of this.wheels) w.rotation.x = this.spin;
    for (const h of this.front) h.rotation.y = pose.steer;
    this.lamps.color.setHex(pose.braking ? 0xff4a58 : 0x8c1238);
    this.glow.opacity = 0.7 + pose.showtime * (0.25 + 0.2 * Math.sin(time * 30));
    this.glow.color.setHex(pose.showtime > 0.1 && Math.floor(time * 10) % 2 ? this.colors.accent : deepen(this.colors.body));
  }
}
