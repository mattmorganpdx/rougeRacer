import * as THREE from 'three';
import type { DriverDef } from '../race/roster';
import { type CarColors, type CarModel, carModel } from './car-models';
import { deepen, WHEEL, wheelGeometry } from './cars/kit';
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

/** What its headlights throw on the road ahead: brightest down the middle, gone at the edges and some way off. */
function beamGeometry(): THREE.BufferGeometry {
  const rows: [z: number, halfWidth: number, level: number][] = [[1.9, 0.7, 0.3], [8, 2.4, 0.42], [16, 3.6, 0.2], [32, 5.2, 0]];
  const pos: number[] = [];
  const col: number[] = [];
  const corner = (x: number, z: number, level: number) => {
    pos.push(x, 0.06, z);
    col.push(level, level * 0.84, level * 0.42);
  };
  rows.slice(1).forEach(([z1, w1, l1], i) => {
    const [z0, w0, l0] = rows[i];
    for (const s of [-1, 1]) {
      for (const [x, z, level] of [[0, z0, l0], [s * w0, z0, 0], [s * w1, z1, 0], [0, z0, l0], [s * w1, z1, 0], [0, z1, l1]]) corner(x, z, level);
    }
  });
  return colored(pos, col);
}

const WHEELS = 4;
/** Drawn half-size of a car whose shadow is the size of the shadow geometry. */
const SHADOW = { halfWidth: 0.95, halfLength: 2.1 };

/** Different shapes in one draw call, one of each. */
function batch(shapes: readonly THREE.BufferGeometry[], material: THREE.Material): THREE.BatchedMesh {
  const vertices = shapes.reduce((sum, g) => sum + g.getAttribute('position').count, 0);
  const mesh = new THREE.BatchedMesh(shapes.length, vertices, 0, material);
  for (const shape of shapes) {
    mesh.addInstance(mesh.addGeometry(shape));
    shape.dispose();
  }
  // Its bounds would be those of the whole field; each shape is still culled on its own.
  mesh.frustumCulled = false;
  return mesh;
}

/**
 * Every car on screen. No two shells, lamps or marks are the same shape, so those are batched; the parts all cars share
 * are instanced. Each driver keeps the same seat however the field is ordered, so changing who the player is, or what they
 * wear, costs no more than a coat of paint.
 */
export class Fleet {
  readonly group = new THREE.Group();
  private models: CarModel[];
  private shells: THREE.BatchedMesh;
  /** Every car's lamps, then every car's mark. */
  private lit: THREE.BatchedMesh;
  private wheels: THREE.InstancedMesh;
  private shadows: THREE.InstancedMesh;
  private pools: THREE.InstancedMesh;
  private flares: THREE.InstancedMesh;
  private auras: THREE.InstancedMesh;
  /** Only at night. */
  private beams: THREE.InstancedMesh | null;
  private glows: number[];
  private materials: THREE.Material[] = [];
  private flareCount = 0;
  private auraCount = 0;

  private color = new THREE.Color();
  private chassis = new THREE.Matrix4();
  private body = new THREE.Matrix4();
  private part = new THREE.Matrix4();
  private turn = new THREE.Matrix4();
  private euler = new THREE.Euler();

  private cast: DriverDef[];
  private seats: ReadonlyMap<string, number>;

  constructor(
    drivers: readonly DriverDef[],
    readonly night = false,
  ) {
    const cast = (this.cast = [...drivers]);
    const n = cast.length;
    this.seats = new Map(cast.map((d, i) => [d.id, i]));
    const paint = this.use(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
    this.models = cast.map((d) => carModel(d.car.body));
    this.shells = batch(cast.map((d, i) => this.models[i].shell(d.colors, d.band)), paint);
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
    this.lit = batch([...cast.map((d, i) => this.models[i].lamps(d.band)), ...cast.map((d, i) => this.models[i].mark(d.band))], lamp);
    for (let i = 0; i < 2 * n; i++) this.lit.setColorAt(i, this.color.setHex(0xffffff));
    this.wheels = instanced(wheelGeometry(), paint, n * WHEELS);
    this.shadows = instanced(new THREE.PlaneGeometry(2.2, 4.3).rotateX(-Math.PI / 2).translate(0, 0.03, 0), shade, n);
    this.pools = instanced(poolGeometry(), light, n);
    const disc = Array.from({ length: 8 }, (_, i): V3 => [Math.sin((i / 4) * Math.PI), Math.cos((i / 4) * Math.PI), 0]);
    this.flares = instanced(fan([0, 0, 0], disc, [1, 0.35, 0.3], [0, 0, 0]), light, this.models.reduce((sum, m) => sum + m.lampSpots.length, 0));
    this.auras = instanced(auraGeometry(), veil, n);
    this.beams = night ? instanced(beamGeometry(), light, n) : null;
    // Every mesh that will be tinted is so from the start: a first tint later on would mean a new shader mid-race.
    for (const mesh of [this.pools, this.flares, this.auras]) {
      for (let i = 0; i < mesh.count; i++) mesh.setColorAt(i, this.color.setHex(0xffffff));
    }
    this.group.add(this.shells, this.lit, ...this.instances);
  }

  /** Repaints whoever is dressed differently. False if they are not the drivers it was built for. */
  dress(drivers: readonly DriverDef[]): boolean {
    if (drivers.length !== this.cast.length || !drivers.every((d) => this.seats.has(d.id))) return false;
    for (const driver of drivers) {
      const i = this.seats.get(driver.id)!;
      if (this.cast[i].colors === driver.colors) continue;
      this.cast[i] = driver;
      this.glows[i] = glowColor(driver.colors);
      const shell = this.models[i].shell(driver.colors, driver.band);
      this.shells.setGeometryAt(i, shell);
      shell.dispose();
    }
    return true;
  }

  private get instances(): THREE.InstancedMesh[] {
    const { wheels, shadows, pools, flares, auras, beams } = this;
    return [wheels, shadows, pools, flares, auras, ...(beams ? [beams] : [])];
  }

  private use<M extends THREE.Material>(material: M): M {
    this.materials.push(material);
    return material;
  }

  /** Call before placing the cars each frame. */
  begin(): void {
    this.flareCount = this.auraCount = 0;
  }

  /** `aura` lets Showtime put a star round the car, which would be in the way on the car the camera follows. If `calm` its light is steady. */
  place(id: string, pose: CarPose, time: number, aura: boolean, calm = false): void {
    const i = this.seats.get(id);
    if (i === undefined) return;
    const { chassis, body, part, turn, euler, color } = this;
    chassis.copy(pose.root).multiply(turn.makeRotationY(pose.yaw));
    body.copy(chassis).multiply(turn.makeRotationFromEuler(euler.set(pose.pitch, 0, pose.roll, 'XYZ')));
    this.shells.setMatrixAt(i, body);
    this.lit.setMatrixAt(i, body);
    this.lit.setMatrixAt(this.cast.length + i, body);
    this.lit.setColorAt(i, color.setHex(pose.braking ? LAMP_ON : LAMP_OFF));

    const model = this.models[i];
    const [wide, tall] = [model.wheelWidth / WHEEL.width, model.wheelRadius / WHEEL.radius];
    model.hubs.forEach((hub, k) => {
      part.makeRotationFromEuler(euler.set(pose.spin, k < 2 ? pose.steer : 0, 0, 'YXZ')).multiply(turn.makeScale(wide, tall, tall)).setPosition(...hub);
      this.wheels.setMatrixAt(i * WHEELS + k, part.premultiply(chassis));
    });
    part.makeScale(model.halfWidth / SHADOW.halfWidth, 1, model.halfLength / SHADOW.halfLength);
    this.shadows.setMatrixAt(i, part.premultiply(chassis));

    const flash = !calm && pose.showtime > 0.1 && Math.floor(time * 10) % 2 === 1;
    const hue = flash ? this.cast[i].colors.accent : this.glows[i];
    const level = 0.7 + pose.showtime * (0.25 + (calm ? 0 : 0.2 * Math.sin(time * 30)));
    const spread = 1 + (aura ? pose.showtime * 0.6 : 0);
    this.pools.setMatrixAt(i, part.makeScale(spread, 1, spread).premultiply(chassis));
    this.pools.setColorAt(i, color.setHex(hue).multiplyScalar(level));

    this.beams?.setMatrixAt(i, chassis);

    if (pose.braking) {
      const flare = Math.max(0.42, pose.distance * FLARE_ANGLE);
      for (const lampAt of model.lampSpots) {
        part.makeScale(flare, flare, 1).setPosition(...lampAt);
        this.flares.setMatrixAt(this.flareCount++, part.premultiply(body));
      }
    }
    if (aura && pose.showtime > 0.02) {
      const beat = pose.showtime * (calm ? 1 : 0.94 + 0.06 * Math.sin(time * 24));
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
      if (o instanceof THREE.InstancedMesh || o instanceof THREE.BatchedMesh) o.dispose();
    });
    for (const m of this.materials) m.dispose();
  }
}
