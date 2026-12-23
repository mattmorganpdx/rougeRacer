import * as THREE from 'three';
import type { BonusStage } from '../bonus';
import { PEDAL_ON } from '../car/physics';
import type { CarInput, CarState } from '../car/types';
import type { EventBus, GamePhase } from '../core/events';
import type { GhostView } from '../core/ghosts';
import type { Options } from '../core/options';
import type { Racer } from '../race/racers';
import type { DriverDef } from '../race/roster';
import type { Hazard } from '../race/tricks';
import { isIn } from '../race/tricks/road';
import type { Track } from '../track/types';
import { attractPose, previewPose } from './attract-camera';
import { CarFx, type FxCar } from './car-fx';
import { carModel } from './car-models';
import { CarView } from './car-view';
import { ChaseCamera, type CameraPose } from './chase-camera';
import type { DebugView } from './debug';
import { Dissolve } from './dissolve';
import { Fleet, glowColor } from './fleet';
import { Overlay, Particles } from './fx';
import { gridPan } from './grid-pan';
import type { GhostCar } from './ghost-car';
import { NameTags } from './name-tags';
import { stagePose } from './stage-camera';
import { loadTheme, themeNow } from './themes';
import type { TrickLooks } from './tricks';
import type { TvCamera } from './tv-camera';
import { World } from './world';

const INTERNAL_HEIGHT = 270;
/** Seconds the venue screen's highlight has to rest on a venue before it is put up, so that going past one costs nothing. */
const PREVIEW_DELAY = 0.25;
/** How fast the flights over a venue go for somebody who would rather have less of them. */
const GENTLE_FLIGHT = 0.3;

// Palette hex in, same hex out: no linear-light round trip anywhere.
THREE.ColorManagement.enabled = false;

/** Draws the race. Reads car state and game events; never changes either. */
export class Renderer {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.4, 3200);
  private world!: World;
  /** Where the race is, whatever is up. */
  private place: Track;
  /** The next world's track and the seconds it has waited, while the old one is still up. */
  private moving: { track: Track; waited: number } | null = null;
  private chase!: ChaseCamera;
  /** One per racer, in the same order: player first. Rebuilt when the cast changes. */
  private views: CarView[] = [];
  private cast: DriverDef[] = [];
  private fleet: Fleet | null = null;
  private tags: NameTags | null = null;
  /** The racers and views of the last frame, for events that name a racer. */
  private drawn = new Map<string, FxCar>();
  private particles = new Particles();
  private fx!: CarFx;
  private overlay = new Overlay();
  private dissolve = new Dissolve();
  /** Null until they have been fetched, which is long before anybody does one. */
  private tricks: TrickLooks | null = null;
  /** Null until they have been fetched, like the tricks. The camera is for the track it was made for. */
  private ghost: GhostCar | null = null;
  private tv: TvCamera | null = null;
  private newTv: ((track: Track) => TvCamera) | null = null;
  private hemi = new THREE.HemisphereLight();
  private key = new THREE.DirectionalLight();
  /** 0..1, how far the light has gone over from the sun to that of the inside of a building. */
  private indoors = 0;
  /** Only ever anything on the dev server, whose tools are no part of the build. */
  private debug: DebugView | null = null;
  private tools: typeof import('./debug') | null = null;

  private time = 0;
  private lastFrame: number | null = null;
  private phase: GamePhase = 'title';
  /** Seconds since the phase last changed. */
  private phaseTime = 0;
  /** Seconds since the 3 of the countdown, which comes a little after the phase begins; null until then. */
  private gridTime: number | null = null;
  private pausedOnGrid = false;
  private boosting = false;
  /** 0..1, how much of a searchlight the player has in their eyes. */
  private dazzle = 0;
  private shake = 0;
  private internalHeight = INTERNAL_HEIGHT;
  private size = new THREE.Vector2();

  /** The theme of `track` has to have been loaded; those of later venues are fetched as they are selected. `options` as in `Options`. */
  constructor(
    private canvas: HTMLCanvasElement,
    track: Track,
    bus: EventBus,
    private options: Pick<Options, 'reducedFlashing' | 'reducedMotion' | 'camera' | 'replayCamera'> = { reducedFlashing: false, reducedMotion: false, camera: 'standard', replayCamera: 'tv' },
  ) {
    this.place = track;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.autoClear = false;
    this.renderer.info.autoReset = false;
    if (import.meta.env.DEV) {
      void import('./debug').then((tools) => {
        this.tools = tools;
        this.debug = tools.readDebugView(window.location.search);
      });
    }

    this.scene.add(this.hemi, this.key, this.key.target, this.particles.points);
    this.moveTo(track);
    void import('./tricks').then(({ TrickLooks }) => {
      this.tricks = new TrickLooks();
      this.scene.add(this.tricks.group);
    });
    void import('./ghost-car').then(({ GhostCar }) => {
      this.ghost = new GhostCar();
      this.scene.add(this.ghost.group);
    });
    void import('./tv-camera').then(({ TvCamera }) => {
      this.newTv = (at) => new TvCamera(at, (s) => this.isIndoors(s));
    });

    bus.on('phase', ({ phase, previous }) => {
      this.phase = phase;
      this.pausedOnGrid = phase === 'paused' && previous === 'countdown';
      this.phaseTime = 0;
      if (phase === 'select') this.world.showcase.restart();
    });
    bus.on('gridReset', () => this.reset());
    bus.on('venueSelected', ({ track }) => {
      this.place = track;
      this.moving = { track, waited: 0 };
      void loadTheme(track.def.theme);
    });
    // Keeps the pan across the grid in step with the clock when frames are slow.
    bus.on('countdown', ({ n }) => (this.gridTime = Math.max(this.gridTime ?? 0, 3 - n)));
    bus.on('checkpoint', ({ index }) => this.world.gates[index]?.hit());
    bus.on('bonusGate', ({ result }) => {
      const [player] = this.drawn.values();
      if (player && result !== 'miss') this.fx.gateStars(player, result === 'perfect');
    });
    // At once, or behind the pause screen there would be nothing to see of it.
    bus.on('optionsChanged', ({ changed }) => (changed.includes('camera') || changed.includes('replayCamera')) && this.chase.snap());
    bus.on('wallHit', ({ speed }) => this.onWallHit(speed));
    bus.on('contact', ({ a, b, speed }) => this.onContact(a, b, speed));

    window.addEventListener('resize', () => this.resize());
    this.resize();
  }

  /** Draw calls and triangles in the last frame, and what the GPU is holding. */
  get stats(): { calls: number; triangles: number; geometries: number; textures: number; programs: number } {
    const { render, memory, programs } = this.renderer.info;
    return { calls: render.calls, triangles: render.triangles, geometries: memory.geometries, textures: memory.textures, programs: programs?.length ?? 0 };
  }

  /** Takes down the venue that is up, if any, and puts up this one. */
  private moveTo(track: Track): void {
    const old = this.world as World | undefined;
    this.moving = null;
    const world = (this.world = new World(track));
    const { key, hemi } = world.scenery.light;
    this.key.color.setHex(key.color);
    this.hemi.color.setHex(hemi.sky);
    this.hemi.groundColor.setHex(hemi.ground);
    this.scene.fog = world.fog;
    this.overlay.setGlare(world.glare);
    this.scene.add(world.root);
    this.chase = new ChaseCamera(track);
    this.particles.clear();
    this.fx = new CarFx(this.particles, track);
    this.indoors = 0;
    if (!old) return;
    old.root.visible = false;
    this.renderer.compile(this.scene, this.camera);
    // Last, so that the shaders they share are never without a user and compiled again.
    old.dispose();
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
    this.world.showcase.restart();
    this.tags?.reset();
    this.ghost?.reset();
    this.boosting = false;
    this.shake = 0;
    this.dazzle = 0;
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
   * `input.brake` lights; the others' come from `Racer.input`. `hazards` are the dirty tricks on the road. With a `bonus`
   * stage the venue dissolves into that, and its car is the only one. The `ghost` is that of Time Attack.
   */
  render(racers: readonly Readonly<Racer>[], input?: Pick<CarInput, 'brake'>, hazards: readonly Readonly<Hazard>[] = [], bonus: BonusStage | null = null, ghost: GhostView | null = null): void {
    const dt = this.frameTime();
    this.time += dt;
    this.changePlace(bonus, dt);
    const stage = bonus?.track === this.world.track ? bonus : null;
    if (stage) racers = [stage.racer];
    if (this.moving) {
      this.moving.waited += dt;
      const rested = this.phase !== 'venue' || this.moving.waited >= PREVIEW_DELAY;
      if (rested && themeNow(this.moving.track.def.theme)) this.moveTo(this.moving.track);
    }
    const { world } = this;
    const field = this.debug ? this.tools!.applyDebugView(this.debug, racers, world.track) : racers;
    const [player, ...rivals] = field;
    const { car } = player;
    const { fleet, tags } = this.build(field);

    const calm = this.options.reducedFlashing;
    if (car.showtime > 0 && !this.boosting && !calm && !this.televised) this.overlay.burst();
    this.boosting = car.showtime > 0;
    this.shake *= Math.exp(-7 * dt);
    if (this.debug?.fx === 'hit' && this.shake < 0.01) this.onWallHit(12);
    if (this.debug?.rivalFx === 'hit' && Math.random() < dt * 4) this.onContact(field[0].id, field[field.length - 1].id, 8);

    const { showcase } = world;
    // Views asked for in the URL are of the track.
    showcase.group.visible = this.phase === 'select' && this.debug?.at == null && !this.debug?.lineup;
    // Until the venue is up they are on the grid of a track that is not there.
    fleet.group.visible = !this.moving;
    fleet.begin();
    field.forEach((racer, i) => {
      // Rivals feather the pedal to trim their speed, which is not braking.
      const { brake } = racer.input;
      const braking = i === 0 ? Math.max(brake, input?.brake ?? 0) > 0.05 : brake >= PEDAL_ON;
      this.views[i].update(racer.car, world.track, braking, this.camera.position, dt);
      if (i === 0 && showcase.group.visible) showcase.update(this.views[0].pose, racer.driver.band, dt);
      fleet.place(racer.id, this.views[i].pose, this.time, i > 0, calm);
    });
    fleet.end();
    this.ghost?.update(this.moving ? null : ghost, car, world.track, this.camera.position, this.time, dt, calm);
    const { showtime } = this.views[0].pose;
    this.lightCars(car, dt);
    this.key.position.set(...(showcase.group.visible ? showcase.light : world.scenery.light.from));
    if (showcase.group.visible) {
      this.key.intensity = showcase.brightness.key;
      this.hemi.intensity = showcase.brightness.hemi;
    }
    this.placeCamera(player, rivals, showtime, dt, stage);
    this.fx.emit([...this.drawn.values()], dt, calm);

    const focal = this.internalHeight / 2 / Math.tan((this.camera.fov * Math.PI) / 360);
    this.particles.update(dt, focal);
    if (this.debug?.trick) hazards = [this.tools!.fakeHazard(this.debug, player, world.track, this.time)];
    this.tricks?.update(hazards, { track: world.track, racers: new Map(field.map((r) => [r.id, r])), time: this.time, calm }, this.camera, focal);
    world.scenery.update({ time: this.time, camera: this.camera, excitement: showtime, sunHeight: showcase.group.visible ? showcase.sunHeight : null, stage, calm });
    for (const g of world.gates) g.update(this.time, dt, calm);
    const racing = this.phase === 'countdown' || this.phase === 'racing' || this.phase === 'paused';
    const tagged = rivals.map(({ driver, position }, i) => ({ driver, position, root: this.views[i + 1].pose.root }));
    tags.update(tagged, racing && !this.debug?.lineup, this.camera, this.renderer.getSize(this.size), this.time, dt);

    const blinded = hazards.some((h) => h.kind === 'spotlight' && h.phase === 'active' && !h.decoyed && h.by !== player.id && isIn(car, player.spec, h, world.track.length));
    // Eyes take longer to get used to the dark again. Going easy on them, both are slow and there is less of it.
    this.dazzle += ((blinded ? (calm ? 0.35 : 1) : 0) - this.dazzle) * (1 - Math.exp(-(calm ? 2 : blinded ? 9 : 4) * dt));
    if (this.dazzle < 0.002) this.dazzle = 0;
    const rush = Math.max(0, (car.speed / player.spec.maxSpeed - 0.8) / 0.2);
    // What is in the player's eyes is not in the lens of somebody by the road.
    const own = this.televised ? 0 : 1;
    this.overlay.update(this.time, dt, own * (stage && calm ? showtime * 0.3 : showtime), own * Math.min(1, rush), this.camera.aspect, own * this.dazzle, calm);

    this.renderer.info.reset();
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);
    this.overlay.render(this.renderer);
    this.dissolve.render(this.renderer);
    if (this.debug) Object.assign(globalThis, { __renderStats: this.stats });
  }

  /** Into a bonus stage once there is nothing left to see of the venue, and straight back out of it. */
  private changePlace(bonus: BonusStage | null, dt: number): void {
    const { dissolve } = this;
    const entering = bonus !== null && bonus.track !== this.world.track;
    if (!bonus) dissolve.clear();
    dissolve.update(dt, entering, this.options.reducedFlashing, this.options.reducedMotion);
    if (entering) {
      this.moving = null;
      if (dissolve.complete && themeNow(bonus.track.def.theme)) this.moveTo(bonus.track);
    } else if (!bonus && this.world.track !== this.place) this.moving ??= { track: this.place, waited: 0 };
  }

  /**
   * Models, views and tags for these racers, kept until the cast changes, which is only between races. The same outfit is
   * always the same object, so comparing objects also catches a change of livery.
   */
  private build(racers: readonly Readonly<Racer>[]): { fleet: Fleet; tags: NameTags } {
    const cast = racers.map((r) => r.driver);
    const night = this.world.track.def.night ?? false;
    let { fleet, tags } = this;
    if (cast.length !== this.cast.length || cast.some((d, i) => d !== this.cast[i])) {
      this.cast = cast;
      this.views = cast.map((d) => new CarView(carModel(d.car.body)));
    }
    if (!fleet || !tags || fleet.night !== night || !fleet.dress(cast)) {
      const old = [fleet, tags];
      this.fleet = fleet = new Fleet(cast, night);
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

  /** A roof swaps the sun for the lights inside as the player's car goes under it. */
  private lightCars(car: CarState, dt: number): void {
    const { key, hemi, indoors } = this.world.scenery.light;
    const inside = this.isIndoors(car.s) ? 1 : 0;
    this.indoors += (inside - this.indoors) * (1 - Math.exp(-8 * dt));
    this.key.intensity = key.intensity * (1 - this.indoors);
    this.hemi.intensity = hemi.intensity * (1 - this.indoors) + this.indoors * indoors(car.s);
  }

  private isIndoors(s: number): boolean {
    const { field, track } = this.world;
    const n = field.indoors.length;
    return Boolean(field.indoors[((Math.floor(s / track.sampleSpacing) % n) + n) % n]);
  }

  /** A replay, from beside the road. */
  private get televised(): boolean {
    return this.phase === 'replay' && this.options.replayCamera === 'tv' && this.newTv !== null;
  }

  private placeCamera(player: Readonly<Racer>, rivals: readonly Readonly<Racer>[], showtime: number, dt: number, stage: BonusStage | null): void {
    this.phaseTime += dt;
    if (this.phase === 'countdown' && this.gridTime !== null) this.gridTime += dt;
    const p = stage ? stagePose(stage) : this.cameraPose(player, rivals, showtime, dt);
    const t = this.time * 60;
    const shake = this.options.reducedMotion || this.televised ? 0 : this.shake + showtime * 0.025;
    this.camera.position.set(
      p.x + Math.sin(t * 1.7) * shake * 0.5,
      p.y + Math.sin(t * 2.3 + 1) * shake * 0.6,
      p.z + Math.cos(t * 1.9) * shake * 0.5,
    );
    this.camera.up.set(Math.sin(t * 1.3) * shake * 0.12, 1, 0);
    this.camera.lookAt(p.tx, p.ty, p.tz);
    // Narrow windows get a taller view so the road edges stay in frame.
    const taller = this.world.showcase.group.visible || this.televised ? 1 : Math.max(1, 1.25 / this.camera.aspect);
    this.camera.fov = Math.min(100, p.fov * taller);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }

  private cameraPose({ car, spec }: Readonly<Racer>, rivals: readonly Readonly<Racer>[], showtime: number, dt: number): CameraPose {
    const { track, flights } = this.world;
    const gentle = this.options.reducedMotion;
    const flown = this.phaseTime * (gentle ? GENTLE_FLIGHT : 1);
    if (this.debug?.lineup) return this.tools!.lineupPose(this.debug, track);
    const parked = this.debug?.at != null;
    if (this.phase === 'title' && !parked) return attractPose(track, flights, flown, car.s);
    if ((this.phase === 'venue' || this.phase === 'tour') && !parked) return previewPose(track, flights, flown);
    if (this.world.showcase.group.visible) return this.world.showcase.view(this.camera.aspect);
    if (this.televised) {
      if (this.tv?.track !== track) this.tv = this.newTv!(track);
      return this.tv.update(car, rivals.map((r) => r.car));
    }
    // A pause during the countdown must not end the grid view.
    const onGrid = this.phase === 'countdown' || this.pausedOnGrid;
    Object.assign(this.chase, { view: this.options.camera, gentle });
    const chase = this.chase.update(car, spec.maxSpeed, showtime, dt, rivals.map((r) => r.car), onGrid && !parked);
    return onGrid && !parked && !gentle ? gridPan(track, this.gridTime ?? 0, car.s, chase) : chase;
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
