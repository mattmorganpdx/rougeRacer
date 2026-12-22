import * as THREE from 'three';
import { PEDAL_ON } from '../car/physics';
import type { CarInput, CarState } from '../car/types';
import type { EventBus, GamePhase } from '../core/events';
import type { Racer } from '../race/racers';
import type { DriverDef } from '../race/roster';
import type { Track } from '../track/types';
import { attractPose } from './attract-camera';
import { CarFx, type FxCar } from './car-fx';
import { carModel } from './car-models';
import { CarView } from './car-view';
import { ChaseCamera, type CameraPose } from './chase-camera';
import { applyDebugView, lineupPose, readDebugView, type DebugView } from './debug';
import { TrackField } from './field';
import { Fleet, glowColor } from './fleet';
import { Overlay, Particles } from './fx';
import { norm, SectorBuilder, type V3 } from './geometry';
import { gridPan } from './grid-pan';
import { buildBillboard, buildStageArch, buildTunnelSigns, Crowd, FerrisWheel, HoloGate, StageLights } from './landmarks';
import { NameTags } from './name-tags';
import { PAL } from './palette';
import { buildRoad } from './road';
import { buildFloor, buildScenery, buildTerrain } from './scenery';
import { Showcase } from './showcase';
import { SignBuilder } from './signs';
import { FOG_FAR, FOG_NEAR, Sea, Sky } from './sky';

const INTERNAL_HEIGHT = 270;
const SECTORS = 14;

// Palette hex in, same hex out: no linear-light round trip anywhere.
THREE.ColorManagement.enabled = false;

/** Draws the race. Reads car state and game events; never changes either. */
export class Renderer {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.4, 3200);
  private field: TrackField;
  private chase: ChaseCamera;
  /** One per racer, in the same order: player first. Rebuilt when the cast changes. */
  private views: CarView[] = [];
  private cast: DriverDef[] = [];
  private fleet: Fleet | null = null;
  private tags: NameTags | null = null;
  /** The racers and views of the last frame, for events that name a racer. */
  private drawn = new Map<string, FxCar>();
  private particles = new Particles();
  private fx: CarFx;
  private overlay = new Overlay();
  private sky: Sky;
  private sea: Sea | null = null;
  private crowd: Crowd;
  private lights: StageLights;
  private wheel: FerrisWheel | null;
  private gates: HoloGate[];
  private hemi = new THREE.HemisphereLight(0xffd8f4, 0xb884d4, 2.7);
  private key = new THREE.DirectionalLight(0xffc48a, 2.2);
  private showcase: Showcase;
  private lightDir: V3;
  private sunHeight: number;
  private tunnel = 0;
  private debug: DebugView | null;

  private time = 0;
  private lastFrame: number | null = null;
  private phase: GamePhase = 'title';
  /** Seconds since the phase last changed. */
  private phaseTime = 0;
  /** Seconds since the 3 of the countdown, which comes a little after the phase begins; null until then. */
  private gridTime: number | null = null;
  private pausedOnGrid = false;
  private boosting = false;
  private shake = 0;
  private internalHeight = INTERNAL_HEIGHT;
  private size = new THREE.Vector2();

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
    this.fx = new CarFx(this.particles, track);
    const sea = field.seaDir;
    const sun: V3 = norm(sea ? [sea.x, 0.15, sea.z] : [-0.5, 0.15, 0.85]);
    // Scenery is lit as if the sun were higher than it is drawn, so tops and sides both catch it.
    const lightDir = (this.lightDir = norm([sun[0], 0.55, sun[2]]));
    this.sunHeight = sun[1];

    this.scene.fog = new THREE.Fog(PAL.fog, FOG_NEAR, FOG_FAR);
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
      this.particles.points,
    );
    if (this.wheel) this.scene.add(this.wheel.group);
    this.showcase = new Showcase(field, sun);
    this.scene.add(this.showcase.group);

    bus.on('phase', ({ phase, previous }) => {
      this.phase = phase;
      this.pausedOnGrid = phase === 'paused' && previous === 'countdown';
      this.phaseTime = 0;
      if (phase === 'select') this.showcase.restart();
    });
    bus.on('gridReset', () => this.reset());
    // Keeps the pan across the grid in step with the clock when frames are slow.
    bus.on('countdown', ({ n }) => (this.gridTime = Math.max(this.gridTime ?? 0, 3 - n)));
    bus.on('checkpoint', ({ index }) => this.gates[index]?.hit());
    bus.on('wallHit', ({ speed }) => this.onWallHit(speed));
    bus.on('contact', ({ a, b, speed }) => this.onContact(a, b, speed));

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

  /** The cars are about to jump back to the grid: leave the last race's effects behind and cut the camera. */
  private reset(): void {
    this.chase.snap();
    this.fx.reset();
    this.overlay.clear();
    this.showcase.restart();
    this.tags?.reset();
    this.boosting = false;
    this.shake = 0;
    this.gridTime = null;
    for (const view of this.views) view.reset();
  }

  private frameTime(): number {
    const now = performance.now();
    const dt = this.lastFrame === null ? 0 : Math.min(0.1, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    return this.phase === 'paused' ? 0 : dt;
  }

  /**
   * Draw one frame. The camera and full-screen effects follow the first racer, the player, whose brake lamps
   * `input.brake` lights; the others' come from `Racer.input`.
   */
  render(racers: readonly Readonly<Racer>[], input?: Pick<CarInput, 'brake'>): void {
    const dt = this.frameTime();
    this.time += dt;
    const field = this.debug ? applyDebugView(this.debug, racers, this.track) : racers;
    const [player, ...rivals] = field;
    const { car } = player;
    const { fleet, tags } = this.build(field);

    if (car.showtime > 0 && !this.boosting) this.overlay.burst();
    this.boosting = car.showtime > 0;
    this.shake *= Math.exp(-7 * dt);
    if (this.debug?.fx === 'hit' && this.shake < 0.01) this.onWallHit(12);
    if (this.debug?.rivalFx === 'hit' && Math.random() < dt * 4) this.onContact(field[0].id, field[field.length - 1].id, 8);

    const { showcase } = this;
    // Views asked for in the URL are of the track.
    showcase.group.visible = this.phase === 'select' && this.debug?.at == null && !this.debug?.lineup;
    fleet.begin();
    field.forEach((racer, i) => {
      // Rivals feather the pedal to trim their speed, which is not braking.
      const { brake } = racer.input;
      const braking = i === 0 ? Math.max(brake, input?.brake ?? 0) > 0.05 : brake >= PEDAL_ON;
      this.views[i].update(racer.car, this.track, braking, this.camera.position, dt);
      if (i === 0 && showcase.group.visible) showcase.update(this.views[0].pose, racer.driver.band, dt);
      fleet.place(racer.id, this.views[i].pose, this.time, i > 0);
    });
    fleet.end();
    const { showtime } = this.views[0].pose;
    this.lightTunnel(car, dt);
    this.key.position.set(...(showcase.group.visible ? showcase.light : this.lightDir));
    if (showcase.group.visible) {
      this.key.intensity = showcase.brightness.key;
      this.hemi.intensity = showcase.brightness.hemi;
    }
    this.placeCamera(player, rivals, showtime, dt);
    this.fx.emit([...this.drawn.values()], dt);

    const focal = this.internalHeight / 2 / Math.tan((this.camera.fov * Math.PI) / 360);
    this.particles.update(dt, focal);
    this.sky.update(this.time, this.camera, showcase.group.visible ? showcase.sunHeight : this.sunHeight);
    this.sea?.update(this.time);
    this.crowd.update(this.time, showtime);
    this.lights.update(this.time, this.camera.position);
    this.wheel?.update(this.time);
    for (const g of this.gates) g.update(this.time, dt);
    const racing = this.phase === 'countdown' || this.phase === 'racing' || this.phase === 'paused';
    const tagged = rivals.map(({ driver, position }, i) => ({ driver, position, root: this.views[i + 1].pose.root }));
    tags.update(tagged, racing && !this.debug?.lineup, this.camera, this.renderer.getSize(this.size), this.time, dt);

    const rush = Math.max(0, (car.speed / player.spec.maxSpeed - 0.8) / 0.2);
    this.overlay.update(this.time, dt, showtime, Math.min(1, rush), this.camera.aspect);

    this.renderer.info.reset();
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);
    this.overlay.render(this.renderer);
    if (this.debug) Object.assign(globalThis, { __renderStats: this.stats });
  }

  /**
   * Models, views and tags for these racers, kept until the cast changes, which is only between races. The same outfit is
   * always the same object, so comparing objects also catches a change of livery.
   */
  private build(racers: readonly Readonly<Racer>[]): { fleet: Fleet; tags: NameTags } {
    const cast = racers.map((r) => r.driver);
    let { fleet, tags } = this;
    if (cast.length !== this.cast.length || cast.some((d, i) => d !== this.cast[i])) {
      this.cast = cast;
      this.views = cast.map((d) => new CarView(carModel(d.car.body)));
    }
    if (!fleet || !tags || !fleet.dress(cast)) {
      const old = [fleet, tags];
      this.fleet = fleet = new Fleet(cast);
      this.tags = tags = new NameTags(Math.max(1, cast.length - 1));
      this.scene.add(fleet.group, tags.mesh);
      // Brake flares, Showtime stars and tags are hidden at first; without this the first of each would drop a frame.
      this.renderer.compile(this.scene, this.camera);
      // Last, so that the shaders they share with the new ones are never without a user and compiled again.
      for (const part of old) part?.dispose();
    }
    this.drawn = new Map(racers.map((r, i) => [r.id, { car: r.car, view: this.views[i], tint: glowColor(r.driver.colors) }]));
    return { fleet, tags };
  }

  /** The tunnel swaps the sun for its own lights as the player's car passes through. */
  private lightTunnel(car: CarState, dt: number): void {
    const inside = this.field.zones[Math.floor(car.s / this.track.sampleSpacing) % this.field.zones.length] === 'tunnel' ? 1 : 0;
    this.tunnel += (inside - this.tunnel) * (1 - Math.exp(-8 * dt));
    const pulse = 0.5 + 0.5 * Math.cos((car.s / (8 * this.track.sampleSpacing)) * Math.PI * 2);
    this.key.intensity = 2.2 * (1 - this.tunnel);
    this.hemi.intensity = 2.7 * (1 - this.tunnel) + this.tunnel * (1.5 + 1.4 * pulse);
  }

  private placeCamera(player: Readonly<Racer>, rivals: readonly Readonly<Racer>[], showtime: number, dt: number): void {
    this.phaseTime += dt;
    if (this.phase === 'countdown' && this.gridTime !== null) this.gridTime += dt;
    const p = this.cameraPose(player, rivals, showtime, dt);
    const t = this.time * 60;
    const shake = this.shake + showtime * 0.025;
    this.camera.position.set(
      p.x + Math.sin(t * 1.7) * shake * 0.5,
      p.y + Math.sin(t * 2.3 + 1) * shake * 0.6,
      p.z + Math.cos(t * 1.9) * shake * 0.5,
    );
    this.camera.up.set(Math.sin(t * 1.3) * shake * 0.12, 1, 0);
    this.camera.lookAt(p.tx, p.ty, p.tz);
    // Narrow windows get a taller view so the road edges stay in frame.
    const taller = this.showcase.group.visible ? 1 : Math.max(1, 1.25 / this.camera.aspect);
    this.camera.fov = Math.min(100, p.fov * taller);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }

  private cameraPose({ car, spec }: Readonly<Racer>, rivals: readonly Readonly<Racer>[], showtime: number, dt: number): CameraPose {
    if (this.debug?.lineup) return lineupPose(this.debug, this.track);
    const parked = this.debug?.at != null;
    if (this.phase === 'title' && !parked) return attractPose(this.track, this.phaseTime, car.s);
    if (this.showcase.group.visible) return this.showcase.view(this.camera.aspect);
    // A pause during the countdown must not end the grid view.
    const onGrid = this.phase === 'countdown' || this.pausedOnGrid;
    const chase = this.chase.update(car, spec.maxSpeed, showtime, dt, rivals.map((r) => r.car), onGrid && !parked);
    return onGrid && !parked ? gridPan(this.track, this.gridTime ?? 0, car.s, chase) : chase;
  }

  private onWallHit(speed: number): void {
    this.shake = Math.max(this.shake, 0.15 + 0.45 * Math.min(1, speed / 14));
    if (this.views.length) this.fx.wallSparks(this.views[0], speed);
  }

  private onContact(a: string, b: string, speed: number): void {
    const [first, second] = [this.drawn.get(a), this.drawn.get(b)];
    if (first && second) this.fx.contactSparks(first.view === this.views[0] ? 'player' : 'rivals', first, second, speed);
  }
}
