import * as THREE from 'three';
import type { DriverDef } from '../race/roster';
import type { CameraPose } from './chase-camera';
import type { TrackField } from './field';
import type { CarPose } from './fleet';
import { add, GeoBuilder, mul, type V3 } from './geometry';
import { PAL } from './palette';

/** Metres past the outermost bend, beyond the boats. */
const OFFSHORE = 330;
/** Metres from the water to where the wheels stand. */
const HEIGHT = 6;
const RADIUS = 2.95;
const SIDES = 24;

/** Radians from the camera's line of sight: nose towards it and off to one side, which is how every car is first seen. */
const FIRST_ANGLE = Math.PI - 0.7;
/** Seconds for one turn of the turntable: past the side, then the tail. */
const TURN_TIME = 18;
/** A car just picked swings in from this much further round, radians, and settles on its springs. */
const ENTRANCE = { angle: 1.4, ease: 6, bounce: 0.07, sway: 17 };

/** Where the camera stands, metres from the turntable and above it, the height it looks at, and how low the sun hangs. */
const VIEW = { back: 9.4, up: 1.55, look: 0.46, fov: 32.5, sun: 0.07 };

/** The select screen's stage: a turntable out at sea, between the camera and the sunset. */
export class Showcase {
  readonly group = new THREE.Group();
  /** Unit direction of the light on the car: from over the camera's shoulder, as the sun is behind the car. */
  readonly light: V3;
  /** Height of the sun, as the y of a unit vector towards it. */
  readonly sunHeight = VIEW.sun;
  readonly view: CameraPose;
  private table = new THREE.Group();
  private neon = new THREE.MeshBasicMaterial({ vertexColors: true });
  private beams: THREE.InstancedMesh;
  private origins: V3[];
  private away: V3;
  private dummy = new THREE.Object3D();
  private turn = new THREE.Matrix4();
  /** Seconds since a car was put on it. */
  private time = 0;

  /** `sun` is the direction towards the sun. */
  constructor(field: TrackField, sun: V3) {
    const flat = Math.hypot(sun[0], sun[2]);
    const away: V3 = (this.away = [sun[0] / flat, 0, sun[2] / flat]);
    const right: V3 = [-away[2], 0, away[0]];
    const { samples } = field.track;
    const along = ({ pos }: (typeof samples)[number]) => pos.x * away[0] + pos.z * away[2];
    const edge = samples.reduce((far, c) => (along(c) > along(far) ? c : far)).pos;
    const at = add([edge.x, 0, edge.z], mul(away, OFFSHORE));
    const top: V3 = [at[0], field.seaLevel + HEIGHT, at[2]];
    this.group.position.set(...top);
    const eye = add(top, add(mul(away, -VIEW.back), [0, VIEW.up, 0]));
    this.view = { x: eye[0], y: eye[1], z: eye[2], tx: top[0], ty: top[1] + VIEW.look, tz: top[2], fov: VIEW.fov };
    this.light = add(add(mul(away, -0.62), mul(right, -0.45)), [0, 0.64, 0]);

    const paint = new THREE.MeshBasicMaterial({ vertexColors: true });
    const deck = new GeoBuilder();
    const lit = new GeoBuilder();
    // Shaded for the light over the camera's shoulder.
    const foot = new GeoBuilder(this.light);
    deck.tube([0, -0.3, 0], [0, 0, 0], RADIUS, RADIUS, SIDES, PAL.plaza);
    deck.star([0, 0.004, 0], [1, 0, 0], [0, 0, 1], RADIUS * 0.94, 0.002, PAL.asphaltA);
    lit.tube([0, -0.12, 0], [0, -0.03, 0], RADIUS + 0.03, RADIUS + 0.03, SIDES, 0xffffff);
    for (let i = 0; i < SIDES; i++) {
      const a = ((i + 0.5) / SIDES) * Math.PI * 2;
      const out: V3 = [Math.sin(a), 0, Math.cos(a)];
      deck.box(add(mul(out, RADIUS), [0, -0.25, 0]), [0.12, 0.09, 0.06], i % 2 ? PAL.yellow : PAL.white, { forward: out });
    }
    foot.tube([0, -0.75, 0], [0, -0.3, 0], RADIUS + 0.35, RADIUS + 0.35, SIDES, 0x6a2fc4);
    foot.tube([0, -HEIGHT - 1, 0], [0, -0.75, 0], RADIUS * 0.5, RADIUS * 0.9, SIDES, PAL.plaza);
    lit.tube([0, -0.4, 0], [0, -0.33, 0], RADIUS + 0.38, RADIUS + 0.38, SIDES, 0xffffff);
    this.table.add(new THREE.Mesh(deck.build(), paint));
    this.group.add(this.table, new THREE.Mesh(foot.build(), paint), new THREE.Mesh(lit.build(), this.neon));

    this.origins = [-9, -5.5, 5.5, 9].map((x) => add(mul(right, x), add(mul(away, 6), [0, -HEIGHT, 0])));
    this.beams = this.buildBeams();
    this.group.add(this.beams);
    this.group.visible = false;
  }

  private buildBeams(): THREE.InstancedMesh {
    const g = new GeoBuilder();
    const p = (i: number, r: number, y: number): V3 => [Math.cos((i / 6) * Math.PI * 2) * r, y, Math.sin((i / 6) * Math.PI * 2) * r];
    for (let i = 0; i < 6; i++) g.quad(p(i, 0.12, 0), p(i + 1, 0.12, 0), p(i + 1, 1.7, 26), p(i, 1.7, 26), 0xffffff);
    const glow = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false });
    const beams = new THREE.InstancedMesh(g.build(), glow, this.origins.length);
    beams.frustumCulled = false;
    return beams;
  }

  /** The next car is about to be put on it. */
  restart(): void {
    this.time = 0;
  }

  /** Stands the car of `pose` on the turntable. */
  update(pose: CarPose, band: DriverDef['band'], dt: number): void {
    this.time += dt;
    const { time, table, group, turn } = this;
    const settle = Math.exp(-ENTRANCE.ease * time);
    const facing = Math.atan2(this.away[0], this.away[2]) + FIRST_ANGLE - (time / TURN_TIME) * Math.PI * 2 + settle * ENTRANCE.angle;
    table.rotation.y = facing;
    pose.root.makeTranslation(group.position).multiply(turn.makeRotationY(facing));
    pose.roll = ENTRANCE.bounce * settle * Math.cos(time * ENTRANCE.sway);
    pose.pitch = pose.yaw = 0;
    pose.steer = 0.38;
    pose.braking = false;
    pose.distance = VIEW.back;

    this.neon.color.setHex(band === 'misfires' ? PAL.hotPink : PAL.cyan);
    this.origins.forEach((at, i) => {
      this.dummy.position.set(...at);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.rotateOnAxis(new THREE.Vector3(...this.away), (i < 2 ? 0.35 : -0.35) + Math.sin(time * 0.6 + i * 1.9) * 0.28);
      this.dummy.updateMatrix();
      this.beams.setMatrixAt(i, this.dummy.matrix);
    });
    this.beams.instanceMatrix.needsUpdate = true;
  }
}
