import * as THREE from 'three';
import type { CarState } from '../car/types';
import type { GhostView } from '../core/ghosts';
import type { DriverDef } from '../race/roster';
import type { Track } from '../track/types';
import { carModel } from './car-models';
import { CarView } from './car-view';
import { WHEEL, wheelGeometry } from './cars/kit';
import { PAL } from './palette';

const VERTEX = `
  varying vec3 vColor2;
  varying vec3 vWorld;
  void main() {
    vColor2 = color;
    vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
    gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
  }`;

/** The ghost of Time Attack: a car made of light, as SYNTHIA would have it. You can see through it, and the more so the nearer it is. */
export class GhostCar {
  readonly group = new THREE.Group();
  private uniforms = { time: { value: 0 }, calm: { value: 0 }, there: { value: 0 }, light: { value: new THREE.Color(PAL.cyan) } };
  /** Its depth first and then its light, or one would see its far side through the near one. Both after everything else that can be seen through. */
  private solid = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide, transparent: true });
  private light = new THREE.ShaderMaterial({
    uniforms: this.uniforms,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    vertexShader: VERTEX,
    fragmentShader: `
      varying vec3 vColor2;
      varying vec3 vWorld;
      uniform float time, calm, there;
      uniform vec3 light;
      void main() {
        vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
        vec3 eye = cameraPosition - vWorld;
        float far = length(eye);
        float rim = 1.0 - abs(dot(n, eye / far));
        float scan = step(0.42, fract(vWorld.y * 7.0 - time * 1.2 * (1.0 - calm)));
        float grey = dot(vColor2, vec3(0.3, 0.6, 0.1));
        vec3 c = mix(light * (0.35 + 0.9 * grey), vColor2, 0.35) + light * (0.55 * rim + 0.22 * scan) + vec3(0.25) * rim * rim;
        float solid = 0.34 + 0.2 * scan + 0.35 * rim;
        gl_FragColor = vec4(c, solid * there * smoothstep(1.5, 8.0, far));
      }`,
  });
  private parts: THREE.Mesh[] = [];
  private wheels: THREE.Mesh[] = [];
  /** 0..1, how far it has faded in. */
  private there = 0;
  private view: CarView | null = null;
  private driver: DriverDef | null = null;
  private turn = new THREE.Matrix4();
  private euler = new THREE.Euler();

  constructor() {
    this.group.visible = false;
  }

  get materials(): THREE.Material[] {
    return [this.solid, this.light];
  }

  private build(driver: DriverDef): void {
    this.clear();
    this.driver = driver;
    const model = carModel(driver.car.body);
    this.view = new CarView(model);
    const add = (geometry: THREE.BufferGeometry) => {
      const meshes = [this.solid, this.light].map((material, i) => {
        const mesh = new THREE.Mesh(geometry, material);
        mesh.matrixAutoUpdate = false;
        mesh.renderOrder = 5 + i;
        mesh.frustumCulled = false;
        return mesh;
      });
      this.group.add(...meshes);
      return meshes;
    };
    this.parts = add(model.shell(driver.colors, driver.band));
    const wheel = wheelGeometry();
    this.wheels = model.hubs.flatMap(() => add(wheel));
  }

  /** `player` is their car, inside which it is not to be seen: on the grid the two are in the same place. */
  update(ghost: GhostView | null, player: Readonly<Pick<CarState, 'x' | 'z'>>, track: Track, eye: THREE.Vector3, time: number, dt: number, calm: boolean): void {
    const { uniforms, group } = this;
    // It fades in on the grid and out at the end of its race.
    this.there = Math.max(0, Math.min(1, this.there + (ghost ? dt : -dt) * 2));
    const apart = ghost ? Math.min(1, Math.max(0, Math.hypot(ghost.car.x - player.x, ghost.car.z - player.z) - 0.8) / 1.4) : 1;
    uniforms.there.value = this.there * apart;
    group.visible = uniforms.there.value > 0.01 && (ghost !== null || this.parts.length > 0);
    if (!group.visible) return;
    uniforms.time.value = time;
    uniforms.calm.value = calm ? 1 : 0;
    if (!ghost) return;
    if (ghost.driver !== this.driver) this.build(ghost.driver);
    const view = this.view!;
    view.update(ghost.car, track, ghost.braking, eye, dt);
    const { pose } = view;
    const { turn, euler } = this;
    const chassis = new THREE.Matrix4().copy(pose.root).multiply(turn.makeRotationY(pose.yaw));
    const body = new THREE.Matrix4().copy(chassis).multiply(turn.makeRotationFromEuler(euler.set(pose.pitch, 0, pose.roll, 'XYZ')));
    for (const part of this.parts) part.matrix.copy(body);
    const { hubs, wheelRadius, wheelWidth } = carModel(ghost.driver.car.body);
    this.wheels.forEach((mesh, k) => {
      const hub = Math.floor(k / 2);
      mesh.matrix.makeRotationFromEuler(euler.set(pose.spin, hub < 2 ? pose.steer : 0, 0, 'YXZ')).multiply(turn.makeScale(wheelWidth / WHEEL.width, wheelRadius / WHEEL.radius, wheelRadius / WHEEL.radius)).setPosition(...hubs[hub]).premultiply(chassis);
    });
  }

  /** The cars are about to jump back to the grid. */
  reset(): void {
    this.there = 0;
    this.view?.reset();
  }

  private clear(): void {
    for (const mesh of [...this.parts, ...this.wheels]) mesh.geometry.dispose();
    this.group.clear();
    this.parts = this.wheels = [];
  }
}
