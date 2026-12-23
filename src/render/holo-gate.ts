import * as THREE from 'three';
import type { TrackSample } from '../track/types';
import { GeoBuilder, mul, UP, type V3 } from './geometry';
import { OVER_GLARE } from './light-show';
import { PAL } from './palette';
import { forwardOf, onRoad, rightOf } from './road';

/** A checkpoint arch projected across the road by SYNTHIA. Flares when the car goes through. */
export class HoloGate {
  readonly mesh: THREE.Mesh;
  private uniforms;

  /** `glare` as in `light-show.ts`. */
  constructor(c: TrackSample, glare: number) {
    const g = new GeoBuilder();
    const half = c.width / 2;
    const outline: [number, number][] = [[-half, 0], [-half, 4.6], [-half * 0.62, 6.5], [half * 0.62, 6.5], [half, 4.6], [half, 0]];
    const r = rightOf(c);
    const back = mul(forwardOf(c), -1);
    const p = (x: number, y: number, k = 1): V3 => onRoad(c, x * k, y);
    // Frame bright, curtain dim: the shader reads brightness from the vertex colour.
    for (let i = 0; i < outline.length - 1; i++) {
      const [a, b] = [outline[i], outline[i + 1]];
      const shrink = 0.9;
      const inY = (y: number) => (y > 5 ? y - 0.8 : y);
      g.quad(p(a[0], a[1]), p(b[0], b[1]), p(b[0], inY(b[1]), shrink), p(a[0], inY(a[1]), shrink), 0xffffff, back);
    }
    g.quad(p(-half, 0), p(half, 0), p(half, 4.6), p(-half, 4.6), 0x1c1c1c, back);
    g.quad(p(-half, 4.6), p(half, 4.6), p(half * 0.62, 6.5), p(-half * 0.62, 6.5), 0x1c1c1c, back);
    for (const x of [-0.42, 0, 0.42]) g.star(onRoad(c, x * half, 7.7 + (x ? 0 : 0.4)), r, UP, x ? 0.8 : 1.35, 0.25, 0xffffff);

    this.uniforms = {
      time: { value: 0 },
      flash: { value: 0 },
      glare: { value: glare },
      calm: { value: 0 },
      cA: { value: new THREE.Color(PAL.cyan) },
      cB: { value: new THREE.Color(PAL.hotPink) },
    };
    this.mesh = new THREE.Mesh(
      g.build(),
      new THREE.ShaderMaterial({
        uniforms: this.uniforms,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        ...OVER_GLARE,
        vertexShader: `
          varying float vLevel;
          varying vec3 vWorld;
          void main() {
            vLevel = color.r;
            vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
            gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
          }`,
        fragmentShader: `
          varying float vLevel;
          varying vec3 vWorld;
          uniform float time, flash, glare, calm;
          uniform vec3 cA, cB;
          void main() {
            float scan = step(0.4, fract(vWorld.y * 1.7 - time * 1.4));
            float shimmer = calm > 0.5 ? 0.9 : 0.85 + 0.15 * sin(time * 23.0);
            float level = mix(vLevel * (0.55 + 0.9 * scan), vLevel, step(0.5, vLevel) * 0.6) * shimmer;
            vec3 c = mix(cA, cB, flash);
            vec3 light = c * level * (0.8 + flash * mix(2.0, 0.3, calm));
            // Going easy on the eyes it is gone by the time they get to it.
            float there = mix(1.0, smoothstep(4.0, 26.0, distance(vWorld, cameraPosition)), calm);
            // By day it is made of something: solid colour with dark lines in it, and a tinted pane.
            vec3 paint = mix(vec3(0.12, 0.05, 0.42), c, max(scan, flash));
            float cover = glare * mix(0.25 + 0.3 * flash, 0.95, step(0.5, vLevel));
            gl_FragColor = vec4(mix(light, paint * cover, glare), cover) * there;
          }`,
      }),
    );
  }

  hit(): void {
    this.uniforms.flash.value = 1;
  }

  update(time: number, dt: number, calm = false): void {
    this.uniforms.calm.value = calm ? 1 : 0;
    this.uniforms.time.value = time;
    this.uniforms.flash.value *= Math.exp(-3 * dt);
  }
}
