import * as THREE from 'three';
import type { Look } from './looks';

/** Metres along a square of the ocean. */
const SQUARE = 26;
const SQUARES = 90;

const color = (hex: number) => ({ value: new THREE.Color(hex) });

/** A chequered sea with a long swell. A ring of light runs out over it on every beat. */
export class Ocean {
  readonly mesh: THREE.Mesh;
  private uniforms;

  constructor({ ocean, fog }: Look) {
    this.uniforms = {
      time: { value: 0 },
      ring: { value: 0 },
      glow: { value: 0 },
      from: { value: new THREE.Vector2() },
      cDark: color(ocean.dark),
      cLight: color(ocean.light),
      cRipple: color(ocean.ripple),
      cFog: color(fog.color),
    };
    const size = SQUARE * SQUARES;
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(size, size, SQUARES, SQUARES).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        uniforms: this.uniforms,
        vertexShader: `
          varying vec3 vWorld;
          uniform float time;
          void main() {
            vec4 w = modelMatrix * vec4(position, 1.0);
            w.y += 2.6 * sin(w.x * 0.021 + time * 0.7) + 2.2 * sin(w.z * 0.017 - time * 0.5 + w.x * 0.006);
            vWorld = w.xyz;
            gl_Position = projectionMatrix * viewMatrix * w;
          }`,
        fragmentShader: `
          varying vec3 vWorld;
          uniform float ring, glow;
          uniform vec2 from;
          uniform vec3 cDark, cLight, cRipple, cFog;
          void main() {
            vec2 cell = floor(vWorld.xz / ${SQUARE.toFixed(1)});
            float odd = mod(cell.x + cell.y, 2.0);
            float dist = length(vWorld.xz - cameraPosition.xz);
            // Squares too far off to tell apart are one colour, or they would shimmer.
            odd = mix(odd, 0.5, smoothstep(260.0, 620.0, dist));
            vec3 c = mix(cDark, cLight, odd) * (0.9 + 0.035 * vWorld.y);
            float off = length((cell + 0.5) * ${SQUARE.toFixed(1)} - from) - ring;
            c = mix(c, cRipple, glow * smoothstep(34.0, 0.0, abs(off)) * (0.35 + 0.65 * odd));
            gl_FragColor = vec4(mix(c, cFog, smoothstep(${fog.near.toFixed(1)}, ${fog.far.toFixed(1)}, dist)), 1.0);
          }`,
      }),
    );
    this.mesh.frustumCulled = false;
  }

  /** `beat` runs from 0 to 1 between two of them; the ring starts where the car is. */
  update(time: number, camera: THREE.Vector3, beat: number, from: { x: number; z: number }, glow: number): void {
    const u = this.uniforms;
    u.time.value = time;
    u.ring.value = 20 + beat * 260;
    u.glow.value = glow * (1 - beat);
    u.from.value.set(from.x, from.z);
    // In whole squares, or the swell would swim.
    const snap = (v: number) => Math.round(v / (2 * SQUARE)) * 2 * SQUARE;
    this.mesh.position.set(snap(camera.x), 0, snap(camera.z));
  }
}
