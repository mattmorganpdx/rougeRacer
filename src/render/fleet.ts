import * as THREE from 'three';
import type { DriverDef } from '../race/roster';
import { type CarColors, type CarModel, carModel } from './car-models';
import { cometModel, deepen, wheelGeometry } from './comet';
import { mixHex, type V3 } from './geometry';
import { PAL } from './palette';

const LAMP_OFF = 0x8c1238;
const LAMP_ON = 0xff4a58;
/** Brake flares never get smaller than this, in radians of view, so braking still shows on a car a few pixels wide. */
const FLARE_ANGLE = 0.012;

export interface CarPose {
  /** Where the car stands on the road. */
  root: THREE.Matrix4;
  /** Visual front-wheel angle, radians, positive left. */
  steer: number;
  /** Body lean, radians, positive lifts the left side. */
  roll: number;
  /** Nose dive, radians, positive drops the nose. */
  pitch: number;
  /** Extra body yaw on top of the heading, radians, positive left. */
  yaw: number;
  /** Radians the wheels have turned. */
  spin: number;
  braking: boolean;
  /** Strength of the Showtime glow, 0..1. */
  showtime: number;
  /** Metres from the camera. */
  distance: number;
}

/** The colour a car throws around it: its paint, unless that is too grey to glow. */
export function glowColor({ body, accent }: CarColors): number {
  const channels = [body >> 16, (body >> 8) & 255, body & 255];
  return Math.max(...channels) - Math.min(...channels) > 0x50 ? deepen(body) : accent;
}

/** Bright in the middle, fading to black at the rim, lying on the road. */
function poolGeometry(): THREE.BufferGeometry {
  const rim = Array.from({ length: 16 }, (_, i): V3 => {
    const a = (i / 16) * Math.PI * 2;
    return [Math.sin(a) * 1.9, 0.05, Math.cos(a) * 3.1];
  });
  return fan([0, 0.05, 0], rim, [1, 1, 1], [0, 0, 0]);
}

function fan(centre: V3, rim: V3[], inner: V3, outer: V3): THREE.BufferGeometry {
  const pos: number[] = [];
  const col: number[] = [];
  rim.forEach((p, i) => {
    pos.push(...centre, ...p, ...rim[(i + 1) % rim.length]);
    col.push(...inner, ...outer, ...outer);
  });
  return colored(pos, col);
}

function colored(pos: number[], col: number[], channels = 3): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, channels));
  return geo;
}

/**
 * A star standing behind the car and a pair of streaks on the road, for a rival in Showtime. Blended rather than added
 * like the other lights, which would vanish against the sunset.
 */
function auraGeometry(): THREE.BufferGeometry {
  const pos: number[] = [];
  const col: number[] = [];
  const star = (i: number, size: number): V3 => {
    const a = (i / 10) * Math.PI * 2;
    const r = (i % 2 ? 0.5 : 1) * size;
    return [Math.sin(a) * r, 0.95 + Math.cos(a) * r, -0.4];
  };
  const tri = (a: V3, b: V3, c: V3, ...levels: number[]) => {
    pos.push(...a, ...b, ...c);
    for (const alpha of levels) col.push(1, 1, 1, alpha);
  };
  for (let i = 0; i < 10; i++) {
    const [a, b, c, d] = [star(i, 2), star(i + 1, 2), star(i, 2.5), star(i + 1, 2.5)];
    tri([0, 0.95, -0.4], a, b, 0.55, 0.15, 0.15);
    tri(a, c, d, 1, 1, 1);
    tri(a, d, b, 1, 1, 1);
  }
  for (const s of [-1, 1]) {
    const [near, far]: [V3, V3] = [[s * 0.8, 0.07, -1.6], [s * 0.8, 0.07, -13]];
    const wide = (p: V3, w: number): V3 => [p[0] + w, p[1], p[2]];
    tri(wide(near, -0.35), wide(near, 0.35), wide(far, 0.12), 0.9, 0.9, 0);
    tri(wide(near, -0.35), wide(far, 0.12), wide(far, -0.12), 0.9, 0, 0);
  }
  return colored(pos, col, 4);
}

/** Lamps and marks come in one instanced pair for each kind of model and band. */
interface Trim {
  lamps: THREE.InstancedMesh;
  marks: THREE.InstancedMesh;
}

const WHEELS = 4;

/** Every car on screen. Only the painted shells are drawn one by one; all the other parts are instanced across the field. */
export class Fleet {
  readonly group = new THREE.Group();
  private shells: THREE.Mesh[];
  private models: CarModel[];
  private trims: Trim[] = [];
  /** Which trim each car wears, and its index within it. */
  private worn: { trim: Trim; slot: number }[] = [];
  private wheels: THREE.InstancedMesh;
  private shadows: THREE.InstancedMesh;
  private pools: THREE.InstancedMesh;
  private flares: THREE.InstancedMesh;
  private auras: THREE.InstancedMesh;
  private glows: number[];
  private materials: THREE.Material[] = [];
  private flareCount = 0;
  private auraCount = 0;

  private color = new THREE.Color();
  private chassis = new THREE.Matrix4();
  private part = new THREE.Matrix4();
  private turn = new THREE.Matrix4();
  private euler = new THREE.Euler();

  constructor(private cast: readonly DriverDef[]) {
    const n = cast.length;
    const paint = this.use(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
    this.models = cast.map((d) => carModel(d.car.body));
    this.shells = cast.map((d, i) => {
      const mesh = new THREE.Mesh(this.models[i].shell(d.colors, d.band), paint);
      mesh.matrixAutoUpdate = false;
      return mesh;
    });
    this.glows = cast.map((d) => glowColor(d.colors));

    const instanced = (geo: THREE.BufferGeometry, material: THREE.Material, count: number) => {
      const mesh = new THREE.InstancedMesh(geo, material, count);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      // Its bounds would be those of the whole field.
      mesh.frustumCulled = false;
      return mesh;
    };
    // Unfogged: fog would add its own colour on top of the light.
    const light = this.use(
      new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }),
    );
    const lamp = this.use(new THREE.MeshBasicMaterial({ vertexColors: true }));
    const veil = this.use(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    const shade = this.use(new THREE.MeshBasicMaterial({ color: PAL.ink, transparent: true, opacity: 0.55, depthWrite: false }));
    const wearers = new Map<string, number[]>();
    const kinds = [...new Set(this.models)];
    cast.forEach(({ band }, i) => {
      const key = `${kinds.indexOf(this.models[i])} ${band}`;
      wearers.set(key, [...(wearers.get(key) ?? []), i]);
    });
    for (const cars of wearers.values()) {
      const [model, { band }] = [this.models[cars[0]], cast[cars[0]]];
      const trim = { lamps: instanced(model.lamps(band), lamp, cars.length), marks: instanced(model.mark(band), lamp, cars.length) };
      this.trims.push(trim);
      cars.forEach((car, slot) => (this.worn[car] = { trim, slot }));
    }
    this.wheels = instanced(wheelGeometry(), paint, n * WHEELS);
    this.shadows = instanced(new THREE.PlaneGeometry(2.2, 4.3).rotateX(-Math.PI / 2).translate(0, 0.03, 0), shade, n);
    this.pools = instanced(poolGeometry(), light, n);
    const disc = Array.from({ length: 8 }, (_, i): V3 => [Math.sin((i / 4) * Math.PI), Math.cos((i / 4) * Math.PI), 0]);
    this.flares = instanced(fan([0, 0, 0], disc, [1, 0.35, 0.3], [0, 0, 0]), light, this.models.reduce((sum, m) => sum + m.lampSpots.length, 0));
    this.auras = instanced(auraGeometry(), veil, n);
    // Every mesh that will be tinted is so from the start: a first tint later on would mean a new shader mid-race.
    for (const mesh of [...this.trims.map((t) => t.lamps), this.pools, this.flares, this.auras]) {
      for (let i = 0; i < mesh.count; i++) mesh.setColorAt(i, this.color.setHex(0xffffff));
    }
    this.group.add(...this.shells, ...this.instances);
  }

  private get instances(): THREE.InstancedMesh[] {
    const { trims, wheels, shadows, pools, flares, auras } = this;
    return [...trims.flatMap((t) => [t.lamps, t.marks]), wheels, shadows, pools, flares, auras];
  }

  private use<M extends THREE.Material>(material: M): M {
    this.materials.push(material);
    return material;
  }

  /** Call before placing the cars each frame. */
  begin(): void {
    this.flareCount = this.auraCount = 0;
  }

  /** `aura` lets Showtime put a star round the car, which would be in the way on the car the camera follows. */
  place(i: number, pose: CarPose, time: number, aura: boolean): void {
    const { chassis, part, turn, euler, color } = this;
    chassis.copy(pose.root).multiply(turn.makeRotationY(pose.yaw));
    const body = this.shells[i].matrix;
    body.copy(chassis).multiply(turn.makeRotationFromEuler(euler.set(pose.pitch, 0, pose.roll, 'XYZ')));
    this.shells[i].matrixWorldNeedsUpdate = true;

    const model = this.models[i];
    const { trim, slot } = this.worn[i];
    trim.marks.setMatrixAt(slot, body);
    trim.lamps.setMatrixAt(slot, body);
    trim.lamps.setColorAt(slot, color.setHex(pose.braking ? LAMP_ON : LAMP_OFF));

    const size = model.wheelRadius / cometModel.wheelRadius;
    model.hubs.forEach((hub, k) => {
      part.makeRotationFromEuler(euler.set(pose.spin, k < 2 ? pose.steer : 0, 0, 'YXZ')).multiply(turn.makeScale(size, size, size)).setPosition(...hub);
      this.wheels.setMatrixAt(i * WHEELS + k, part.premultiply(chassis));
    });
    part.makeScale(model.halfWidth / cometModel.halfWidth, 1, model.halfLength / cometModel.halfLength);
    this.shadows.setMatrixAt(i, part.premultiply(chassis));

    const flash = pose.showtime > 0.1 && Math.floor(time * 10) % 2 === 1;
    const hue = flash ? this.cast[i].colors.accent : this.glows[i];
    const level = 0.7 + pose.showtime * (0.25 + 0.2 * Math.sin(time * 30));
    const spread = 1 + (aura ? pose.showtime * 0.6 : 0);
    this.pools.setMatrixAt(i, part.makeScale(spread, 1, spread).premultiply(chassis));
    this.pools.setColorAt(i, color.setHex(hue).multiplyScalar(level));

    if (pose.braking) {
      const flare = Math.max(0.42, pose.distance * FLARE_ANGLE);
      for (const lampAt of model.lampSpots) {
        part.makeScale(flare, flare, 1).setPosition(...lampAt);
        this.flares.setMatrixAt(this.flareCount++, part.premultiply(body));
      }
    }
    if (aura && pose.showtime > 0.02) {
      const beat = pose.showtime * (0.94 + 0.06 * Math.sin(time * 24));
      this.auras.setMatrixAt(this.auraCount, part.makeScale(beat, beat, pose.showtime).premultiply(chassis));
      this.auras.setColorAt(this.auraCount++, color.setHex(mixHex(hue, PAL.white, flash ? 0.5 : 0.1)));
    }
  }

  /** Call once every car is placed. */
  end(): void {
    this.flares.count = this.flareCount;
    this.auras.count = this.auraCount;
    this.flares.visible = this.flareCount > 0;
    this.auras.visible = this.auraCount > 0;
    for (const mesh of this.instances) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  dispose(): void {
    this.group.removeFromParent();
    this.group.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose();
      if (o instanceof THREE.InstancedMesh) o.dispose();
    });
    for (const m of this.materials) m.dispose();
  }
}
