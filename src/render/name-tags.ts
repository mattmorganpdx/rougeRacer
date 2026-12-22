import * as THREE from 'three';
import type { DriverDef } from '../race/roster';
import { PAL } from './palette';
import { paintTag, TAG_HEIGHT, TAG_WIDTH, tagWidth } from './tag-art';
import { pickTags, type TagCandidate } from './tag-select';

/** Where a tag's pointer ends: metres above the road, clear of the roof. */
const ANCHOR = 1.65;
/** 1/s. Out faster than in, so that one tag has gone before another takes its place. */
const EASE = { in: 9, out: 25 };
/** Metres. */
const CAR_WIDTH = 1.9;

export interface Tagged {
  driver: DriverDef;
  position: number;
  /** Where the car stands. */
  root: THREE.Matrix4;
}

/**
 * SYNTHIA's labels over nearby cars. Drawn in the scene one picture pixel to one game pixel, however far the car is, and
 * hidden by whatever hides the space above its roof.
 */
export class NameTags {
  readonly mesh: THREE.Mesh;
  private pixels: Uint8Array;
  private texture: THREE.DataTexture;
  private anchors: THREE.BufferAttribute;
  private levels: THREE.BufferAttribute;
  private uniforms = { map: { value: null as THREE.Texture | null }, screen: { value: new THREE.Vector2(1, 1) }, time: { value: 0 } };
  private level: number[];
  /** Whose tag each was last painted as, and in what place. */
  private painted: { driver: DriverDef | null; position: number }[];
  private at = new THREE.Vector3();

  /** Room for `count` cars, one tag each. */
  constructor(count: number) {
    this.level = Array(count).fill(0);
    this.painted = Array.from({ length: count }, () => ({ driver: null, position: 0 }));
    this.pixels = new Uint8Array(TAG_WIDTH * TAG_HEIGHT * 4 * count);
    this.texture = new THREE.DataTexture(this.pixels, TAG_WIDTH, TAG_HEIGHT * count);
    this.uniforms.map.value = this.texture;

    const corner: number[] = [];
    const uv: number[] = [];
    const index: number[] = [];
    for (let i = 0; i < count; i++) {
      for (const [x, y] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
        corner.push(x * TAG_WIDTH - TAG_WIDTH / 2, y * TAG_HEIGHT);
        uv.push(x, (i + 1 - y) / count);
      }
      index.push(...[0, 1, 2, 0, 2, 3].map((k) => i * 4 + k));
    }
    const geo = new THREE.BufferGeometry();
    this.anchors = new THREE.BufferAttribute(new Float32Array(count * 12), 3).setUsage(THREE.DynamicDrawUsage);
    this.levels = new THREE.BufferAttribute(new Float32Array(count * 4), 1).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', this.anchors);
    geo.setAttribute('level', this.levels);
    geo.setAttribute('corner', new THREE.Float32BufferAttribute(corner, 2));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(index);
    this.mesh = new THREE.Mesh(
      geo,
      new THREE.ShaderMaterial({
        uniforms: this.uniforms,
        transparent: true,
        depthWrite: false,
        vertexShader: `
          attribute vec2 corner;
          attribute float level;
          varying vec2 vUv;
          varying float vLevel;
          uniform vec2 screen;
          void main() {
            vUv = uv;
            vLevel = level;
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vec4 p = projectionMatrix * mv;
            // Tested as if nearer than the car, so its smoke and stars pass behind, but never in front of the player's.
            float depth = max(min(-mv.z, 7.5), -mv.z * 0.5);
            vec4 near = projectionMatrix * vec4(0.0, 0.0, -depth, 1.0);
            // Whole pixels, or the lettering would swim.
            vec2 px = floor((p.xy / p.w * 0.5 + 0.5) * screen) + corner;
            gl_Position = level > 0.0 ? vec4((px / screen * 2.0 - 1.0) * p.w, near.z / near.w * p.w, p.w) : vec4(2.0, 2.0, 2.0, 1.0);
          }`,
        fragmentShader: `
          varying vec2 vUv;
          varying float vLevel;
          uniform sampler2D map;
          uniform float time;
          void main() {
            vec4 c = texture2D(map, vUv);
            // A bright line rolls down the hologram now and then.
            float roll = step(abs(fract(vUv.y * ${count.toFixed(1)} - time * 0.6) - 0.5), 0.06);
            gl_FragColor = vec4(c.rgb + roll * 0.18, c.a * vLevel);
          }`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
  }

  reset(): void {
    this.level.fill(0);
  }

  /** `cars` in the same order every time, until a `reset`. With `on` false, any tags showing fade away. */
  update(cars: readonly Tagged[], on: boolean, camera: THREE.PerspectiveCamera, screen: { width: number; height: number }, time: number, dt: number): void {
    const { at } = this;
    const focal = (camera.projectionMatrix.elements[5] * screen.height) / 2;
    const candidates = cars.map(({ driver, position, root }, i): TagCandidate => {
      at.set(0, ANCHOR, 0).applyMatrix4(root);
      for (let k = 0; k < 4; k++) this.anchors.setXYZ(i * 4 + k, at.x, at.y, at.z);
      const depth = -at.applyMatrix4(camera.matrixWorldInverse).z;
      at.applyMatrix4(camera.projectionMatrix);
      return {
        id: driver.id,
        x: (at.x * 0.5 + 0.5) * screen.width,
        y: (0.5 - at.y * 0.5) * screen.height,
        depth,
        width: tagWidth(String(position), driver.name),
        carWidth: (CAR_WIDTH * focal) / Math.max(1, depth),
      };
    });
    const shown = new Set(cars.filter((_, i) => this.level[i] > 0).map((c) => c.driver.id));
    const wanted = on ? pickTags(candidates, shown, screen, TAG_HEIGHT) : new Map<string, number>();

    let any = false;
    cars.forEach(({ driver, position }, i) => {
      const target = wanted.get(driver.id) ?? 0;
      this.level[i] += (target - this.level[i]) * (1 - Math.exp(-(target > this.level[i] ? EASE.in : EASE.out) * dt));
      if (target === 0 && this.level[i] < 0.03) this.level[i] = 0;
      for (let k = 0; k < 4; k++) this.levels.setX(i * 4 + k, this.level[i]);
      if (this.level[i] === 0) return;
      any = true;
      if (this.painted[i].position !== position || this.painted[i].driver !== driver) this.paint(i, driver, position);
    });
    this.mesh.visible = any;
    this.anchors.needsUpdate = this.levels.needsUpdate = true;
    this.uniforms.screen.value.set(screen.width, screen.height);
    this.uniforms.time.value = time;
  }

  private paint(i: number, driver: DriverDef, position: number): void {
    const { name, colors, band } = driver;
    const size = TAG_WIDTH * TAG_HEIGHT * 4;
    paintTag(this.pixels.subarray(i * size, (i + 1) * size), {
      place: String(position),
      name,
      paint: colors.body,
      border: band === 'misfires' ? PAL.hotPink : PAL.cyan,
    });
    this.painted[i] = { driver, position };
    this.texture.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.texture.dispose();
  }
}
