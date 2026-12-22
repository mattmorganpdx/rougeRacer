import * as THREE from 'three';
import type { CarInput, CarState } from '../car/types';
import type { EventBus, GamePhase } from '../core/events';
import { surfaceY } from '../track/query';
import type { Track } from '../track/types';
import { attractPose } from './attract-camera';
import { ChaseCamera, slipAngle, TOP_SPEED } from './chase-camera';
import { Comet } from './comet';
import { applyDebugView, readDebugView, type DebugView } from './debug';
import { TrackField } from './field';
import { Overlay, Particles } from './fx';
import { norm, SectorBuilder, type V3 } from './geometry';
import { buildBillboard, buildStageArch, buildTunnelSigns, Crowd, FerrisWheel, HoloGate, StageLights } from './landmarks';
import { PAL } from './palette';
import { buildRoad } from './road';
import { buildFloor, buildScenery, buildTerrain } from './scenery';
import { SignBuilder } from './signs';
import { FOG_FAR, FOG_NEAR, Sea, Sky } from './sky';

const INTERNAL_HEIGHT = 270;
const SECTORS = 14;
/** Drawn size of the car, for keeping it out of the walls. */
const HALF_LENGTH = 2.1;
const HALF_WIDTH = 0.95;

// Palette hex in, same hex out: no linear-light round trip anywhere.
THREE.ColorManagement.enabled = false;

/** Draws the race. Reads car state and game events; never changes either. */
export class Renderer {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.4, 3200);
  private field: TrackField;
  private chase: ChaseCamera;
  private comet = new Comet();
  private particles = new Particles();
  private overlay = new Overlay();
  private sky: Sky;
  private sea: Sea | null = null;
  private crowd: Crowd;
  private lights: StageLights;
  private wheel: FerrisWheel | null;
  private gates: HoloGate[];
  private hemi = new THREE.HemisphereLight(0xffd8f4, 0x9a5ac0, 2.7);
  private key = new THREE.DirectionalLight(0xffc48a, 2.2);
  private tunnel = 0;
  private debug: DebugView | null;

  private time = 0;
  private lastFrame: number | null = null;
  private phase: GamePhase = 'title';
  /** Seconds since the title screen came up. */
  private titleTime = 0;
  private boosting = false;
  /** 0..1, eased towards whether Showtime is on. */
  private showtime = 0;
  private shake = 0;
  private smokeDebt = 0;
  private starDebt = 0;
  private lastSpeed = 0;
  private lean = 0;
  private dive = 0;
  private internalHeight = INTERNAL_HEIGHT;

  constructor(
    private canvas: HTMLCanvasElement,
    private track: Track,
    bus: EventBus,
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.autoClear = false;
    this.renderer.info.autoReset = false;
    this.debug = import.meta.env.DEV ? readDebugView(window.location.search) : null;

    const field = (this.field = new TrackField(track));
    this.chase = new ChaseCamera(track);
    const sea = field.seaDir;
    const sun: V3 = norm(sea ? [sea.x, 0.15, sea.z] : [-0.5, 0.15, 0.85]);
    // Scenery is lit as if the sun were higher than it is drawn, so tops and sides both catch it.
    const lightDir = norm([sun[0], 0.55, sun[2]]);

    this.scene.fog = new THREE.Fog(PAL.fog, FOG_NEAR, FOG_FAR);
    this.key.position.set(...lightDir);
    this.scene.add(this.hemi, this.key, this.key.target);

    this.sky = new Sky(sun, sea !== null);
    this.scene.add(this.sky.group);

    const mid = track.samples.reduce((a, c) => ({ x: a.x + c.pos.x / track.samples.length, z: a.z + c.pos.z / track.samples.length }), { x: 0, z: 0 });
    if (sea) {
      this.sea = new Sea(field.seaLevel, mid, sun);
      this.scene.add(this.sea.mesh);
    } else {
      this.scene.add(buildFloor(field.seaLevel, mid));
    }

    const sectors = new SectorBuilder(track.length, SECTORS, lightDir);
    const signs = new SignBuilder();
    buildRoad(field, sectors);
    buildScenery(field, sectors, signs);
    buildStageArch(field, sectors, signs);
    buildTunnelSigns(field, sectors, signs);
    buildBillboard(field, sectors, signs);
    this.crowd = new Crowd(field, sectors);
    this.lights = new StageLights(field);
    this.wheel = FerrisWheel.create(field, lightDir);
    this.gates = track.def.checkpoints.map((f) => new HoloGate(track.sampleAt(f * track.length)));

    this.scene.add(
      buildTerrain(field, lightDir),
      sectors.build(new THREE.MeshBasicMaterial({ vertexColors: true })),
      signs.build(),
      this.crowd.group,
      this.lights.mesh,
      ...this.gates.map((g) => g.mesh),
      this.comet.root,
      this.particles.points,
    );
    if (this.wheel) this.scene.add(this.wheel.group);

    bus.on('phase', ({ phase }) => {
      this.phase = phase;
      this.titleTime = 0;
    });
    bus.on('gridReset', () => this.reset());
    bus.on('checkpoint', ({ index }) => this.gates[index]?.hit());
    bus.on('wallHit', ({ speed }) => this.onWallHit(speed));

    window.addEventListener('resize', () => this.resize());
    this.resize();
  }

  /** Draw calls and triangles in the last frame. */
  get stats(): { calls: number; triangles: number } {
    const { calls, triangles } = this.renderer.info.render;
    return { calls, triangles };
  }

  private resize(): void {
    const width = Math.max(1, this.canvas.clientWidth);
    const height = Math.max(1, this.canvas.clientHeight);
    // Whole-number upscale, so every game pixel is the same size on screen.
    const device = height * window.devicePixelRatio;
    this.internalHeight = Math.max(1, Math.round(device / Math.max(1, Math.round(device / INTERNAL_HEIGHT))));
    this.renderer.setSize(Math.max(1, Math.round((this.internalHeight * width) / height)), this.internalHeight, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  /** The car is about to jump back to the grid: leave the last race's effects behind and cut the camera. */
  private reset(): void {
    this.chase.snap();
    this.particles.clear();
    this.overlay.clear();
    this.boosting = false;
    this.showtime = this.shake = this.lean = this.dive = this.lastSpeed = 0;
  }

  private frameTime(): number {
    const now = performance.now();
    const dt = this.lastFrame === null ? 0 : Math.min(0.1, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    return this.phase === 'paused' ? 0 : dt;
  }

  /** Draw one frame. `input.brake` lights the brake lamps. */
  render(state: CarState, input?: Pick<CarInput, 'brake'>): void {
    const dt = this.frameTime();
    this.time += dt;
    const car = this.debug ? applyDebugView(this.debug, state, this.track) : state;
    const slip = slipAngle(car);

    if (car.showtime > 0 && !this.boosting) this.overlay.burst();
    this.boosting = car.showtime > 0;
    this.showtime += ((car.showtime > 0 ? 1 : 0) - this.showtime) * (1 - Math.exp(-(car.showtime > 0 ? 12 : 5) * dt));
    if (this.showtime < 0.002) this.showtime = 0;
    this.shake *= Math.exp(-7 * dt);
    if (this.debug?.fx === 'hit' && this.shake < 0.01) this.onWallHit(12);

    this.placeCar(car, slip, (input?.brake ?? 0) > 0.05 || this.debug?.fx === 'brake', dt);
    this.placeCamera(car, dt);
    this.emit(car, slip, dt);

    const focal = this.internalHeight / 2 / Math.tan((this.camera.fov * Math.PI) / 360);
    this.particles.update(dt, focal);
    this.sky.update(this.time, this.camera);
    this.sea?.update(this.time);
    this.crowd.update(this.time, this.showtime);
    this.lights.update(this.time, this.camera.position);
    this.wheel?.update(this.time);
    for (const g of this.gates) g.update(this.time, dt);

    const rush = Math.max(0, (car.speed / TOP_SPEED - 0.8) / 0.2);
    this.overlay.update(this.time, dt, this.showtime, Math.min(1, rush), this.camera.aspect);

    this.renderer.info.reset();
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);
    this.overlay.render(this.renderer);
    if (this.debug) Object.assign(globalThis, { __renderStats: this.stats });
  }

  private placeCar(car: CarState, slip: number, braking: boolean, dt: number): void {
    const c = this.track.sampleAt(car.s);
    // Sit the car on the drawn road surface, banking and gradient included.
    const up = new THREE.Vector3(c.up.x, c.up.y, c.up.z);
    const forward = new THREE.Vector3(Math.sin(car.heading), 0, Math.cos(car.heading));
    forward.addScaledVector(up, -forward.dot(up)).normalize();
    const left = new THREE.Vector3().crossVectors(up, forward);
    this.comet.root.matrixAutoUpdate = false;
    // The sim's wall contact ignores the car's length, so a yawed car is drawn nudged in until its corners clear.
    const across = Math.abs(forward.x * c.right.x + forward.z * c.right.z);
    const room = Math.max(0, c.width / 2 - HALF_LENGTH * across - HALF_WIDTH * Math.sqrt(Math.max(0, 1 - across * across)));
    const lateral = Math.max(-room, Math.min(room, car.lateral));
    const nudge = lateral - car.lateral;
    this.comet.root.matrix
      .makeBasis(left, up, forward)
      .setPosition(car.x + c.right.x * nudge, surfaceY(c, lateral), car.z + c.right.z * nudge);

    const accel = dt > 0 ? (car.speed - this.lastSpeed) / dt : 0;
    this.lastSpeed = car.speed;
    const ease = 1 - Math.exp(-9 * dt);
    const grip = Math.min(1, Math.abs(car.speed) / 25);
    this.lean += (-car.steer * 0.055 * grip - slip * 0.24 - this.lean) * ease;
    this.dive += (Math.max(-0.05, Math.min(0.06, -accel * 0.0028)) - this.dive) * ease;
    this.comet.update(
      {
        travel: car.speed * dt,
        steer: Math.max(-0.6, Math.min(0.6, -car.steer * 0.35 + slip * 0.8)),
        roll: this.lean,
        pitch: this.dive,
        yaw: -slip * 0.18,
        braking,
        showtime: this.showtime,
      },
      this.time,
    );

    const inside = this.field.zones[Math.floor(car.s / this.track.sampleSpacing) % this.field.zones.length] === 'tunnel' ? 1 : 0;
    this.tunnel += (inside - this.tunnel) * (1 - Math.exp(-8 * dt));
    const pulse = 0.5 + 0.5 * Math.cos((car.s / (8 * this.track.sampleSpacing)) * Math.PI * 2);
    this.key.intensity = 2.2 * (1 - this.tunnel);
    this.hemi.intensity = 2.7 * (1 - this.tunnel) + this.tunnel * (1.5 + 1.4 * pulse);
  }

  private placeCamera(car: CarState, dt: number): void {
    this.titleTime += dt;
    const attract = this.phase === 'title' && this.debug?.at == null;
    const p = attract ? attractPose(this.track, this.titleTime) : this.chase.update(car, this.showtime, dt);
    const t = this.time * 60;
    const shake = this.shake + this.showtime * 0.025;
    this.camera.position.set(
      p.x + Math.sin(t * 1.7) * shake * 0.5,
      p.y + Math.sin(t * 2.3 + 1) * shake * 0.6,
      p.z + Math.cos(t * 1.9) * shake * 0.5,
    );
    this.camera.up.set(Math.sin(t * 1.3) * shake * 0.12, 1, 0);
    this.camera.lookAt(p.tx, p.ty, p.tz);
    // Narrow windows get a taller view so the road edges stay in frame.
    this.camera.fov = Math.min(100, p.fov * Math.max(1, 1.25 / this.camera.aspect));
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }

  /** World position of a point given in the car's frame (x left, y up, z forward). */
  private onCar(x: number, y: number, z: number): THREE.Vector3 {
    return new THREE.Vector3(x, y, z).applyMatrix4(this.comet.root.matrix);
  }

  private emit(car: CarState, slip: number, dt: number): void {
    const rnd = (spread: number) => (Math.random() - 0.5) * spread;
    if (car.drifting) {
      this.smokeDebt += dt * (80 + 90 * Math.min(1, Math.abs(slip) / 0.6));
      while (this.smokeDebt > 1) {
        this.smokeDebt--;
        const at = this.onCar(Math.random() < 0.5 ? 0.9 : -0.9, 0.2, -1.4 + rnd(0.4));
        const v = new THREE.Vector3(car.vx * 0.55 + rnd(4), 0.6 + Math.random() * 1.4, car.vz * 0.55 + rnd(4));
        const tone = [PAL.white, 0xffc4ec, 0xd8c4ff][Math.floor(Math.random() * 3)];
        this.particles.spawn('smoke', at, v, 0.35 + Math.random() * 0.4, 0.4 + Math.random() * 0.4, tone);
      }
    }
    if (car.showtime > 0) {
      this.starDebt += dt * 70;
      while (this.starDebt > 1) {
        this.starDebt--;
        const at = this.onCar(rnd(9), 0.3 + Math.random() * 3, 2 + rnd(10));
        const v = new THREE.Vector3(car.vx * 0.55 + rnd(5), 1 + Math.random() * 4, car.vz * 0.55 + rnd(5));
        const tone = [PAL.hotPink, PAL.cyan, PAL.yellow, PAL.white][Math.floor(Math.random() * 4)];
        this.particles.spawn('star', at, v, 0.3 + Math.random() * 0.5, 0.7 + Math.random() * 0.5, tone);
      }
    }
  }

  private onWallHit(speed: number): void {
    const force = Math.min(1, speed / 14);
    this.shake = Math.max(this.shake, 0.15 + 0.45 * force);
    const car = this.comet.root.matrix.elements;
    const at = new THREE.Vector3(car[12], car[13] + 0.6, car[14]);
    const p = this.track.project(at.x, at.z);
    const side = Math.sign(p.lateral) || 1;
    at.x += p.sample.right.x * side;
    at.z += p.sample.right.z * side;
    for (let i = 0; i < 10 + force * 16; i++) {
      const v = new THREE.Vector3(
        p.sample.tangent.x * 14 * Math.random() - p.sample.right.x * side * Math.random() * 6,
        2 + Math.random() * 5,
        p.sample.tangent.z * 14 * Math.random() - p.sample.right.z * side * Math.random() * 6,
      );
      this.particles.spawn('spark', at, v, 0.12 + Math.random() * 0.12, 0.3 + Math.random() * 0.4, i % 3 ? PAL.yellow : PAL.white);
    }
  }
}
