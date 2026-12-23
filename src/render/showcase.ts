import * as THREE from 'three';
import type { DriverDef } from '../race/roster';
import { BAND_LIGHT } from './car-models';
import type { CameraPose } from './chase-camera';
import type { TrackField } from './field';
import type { CarPose } from './fleet';
import { add, GeoBuilder, mul, sunset, type V3 } from './geometry';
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

/** Where the camera stands, metres from the turntable and above it, the height of the middle of a car, and how low the sun hangs. */
const VIEW = { back: 13, up: 2.3, middle: 0.6, sun: 0.07 };
/** More light from all round than out on the track, or the dark liveries are lost in front of the sunset. */
const STAGE_LIGHT = { key: 2.2, hemi: 3.1 };
/** The deck is pale for the same reason: tyres and sills have to stand out against it. */
const DECK = { top: 0x7d5fd0, star: 0x9b80e6 };
/** How far any car reaches to one side as it turns, as a slope from the camera: its corners, at their nearest. */
const REACH = 0.215;
/**
 * The part of the window that `ui.css` leaves for the car, as fractions of the window's width from its middle, and where
 * in its height the car goes, from -1 at the bottom to 1. Upright windows have the panels above and below instead. In
 * a window relatively wider than `widest` the panels stop growing, and so does the car.
 */
const GAP = { left: -0.168, right: 0.212, y: -0.13, widest: 16 / 9 };
const GAP_UPRIGHT = { left: -0.38, right: 0.38, y: -0.06, widest: 9 / 16 };

/**
 * For a window of this shape, as close as the camera can be with the whole turn of the car clear of the panels. `x` and
 * `y` are where to put the car, as slopes from the camera.
 */
function lens(aspect: number): { fov: number; x: number; y: number } {
  const { left, right, y, widest } = aspect > 1 ? GAP : GAP_UPRIGHT;
  const width = Math.min(aspect, widest);
  const tan = REACH / ((right - left) * width);
  return { fov: (Math.atan(tan) * 360) / Math.PI, x: (left + right) * width * tan, y: y * tan };
}

/** The select screen's stage: a turntable out at sea, between the camera and the sunset. */
export class Showcase {
  readonly group = new THREE.Group();
  /** Unit direction of the light on the car: from over the camera's shoulder, as the sun is behind the car. */
  readonly light: V3;
  readonly brightness = STAGE_LIGHT;
  /** Height of the sun, as the y of a unit vector towards it. */
  readonly sunHeight = VIEW.sun;
  private eye: V3;
  private right: V3;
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
    const right: V3 = (this.right = [-away[2], 0, away[0]]);
    const { samples } = field.track;
    const along = ({ pos }: (typeof samples)[number]) => pos.x * away[0] + pos.z * away[2];
    const edge = samples.reduce((far, c) => (along(c) > along(far) ? c : far)).pos;
    const at = add([edge.x, 0, edge.z], mul(away, OFFSHORE));
    const top: V3 = [at[0], field.seaLevel + HEIGHT, at[2]];
    this.group.position.set(...top);
    this.eye = add(top, add(mul(away, -VIEW.back), [0, VIEW.up, 0]));
    this.light = add(add(mul(away, -0.62), mul(right, -0.45)), [0, 0.64, 0]);

    const paint = new THREE.MeshBasicMaterial({ vertexColors: true });
    const deck = new GeoBuilder();
    const lit = new GeoBuilder();
    // Shaded for the light over the camera's shoulder.
    const foot = new GeoBuilder(sunset(this.light));
    deck.tube([0, -0.3, 0], [0, 0, 0], RADIUS, RADIUS, SIDES, DECK.top);
    deck.star([0, 0.004, 0], [1, 0, 0], [0, 0, 1], RADIUS * 0.94, 0.002, DECK.star);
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

  /** For a window this many times as wide as it is high. Its field of view already allows for a narrow one. */
  view(aspect: number): CameraPose {
    const { fov, x, y } = lens(aspect);
    const { x: cx, y: cy, z: cz } = this.group.position;
    const [ex, ey, ez] = this.eye;
    const [tx, ty, tz] = add([cx, cy + VIEW.middle - y * VIEW.back, cz], mul(this.right, -x * VIEW.back));
    return { x: ex, y: ey, z: ez, tx, ty, tz, fov };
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

    this.neon.color.setHex(BAND_LIGHT[band]);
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
