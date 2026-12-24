import * as THREE from 'three';
import { PAL } from './palette';

/** Seconds for the picture to go, and for the next one to come. */
const OUT = 0.9;
const IN = 0.7;

/** SYNTHIA taking a venue apart: blocks of hologram that spread until there is nothing else, and then clear. Or, for whoever would rather have it plain, a fade. */
export class Dissolve {
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private uniforms = { level: { value: 0 }, calm: { value: 0 }, plain: { value: 0 }, cA: { value: new THREE.Color(PAL.cyan) }, cB: { value: new THREE.Color(PAL.violet) }, cInk: { value: new THREE.Color(PAL.ink) } };

  constructor() {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        uniforms: this.uniforms,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: `
          uniform float level, calm, plain;
          uniform vec3 cA, cB, cInk;
          float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          void main() {
            if (plain > 0.5) {
              gl_FragColor = vec4(cInk, level);
              return;
            }
            vec2 cell = floor(gl_FragCoord.xy / 9.0);
            float h = 0.6 * hash(cell) + 0.4 * hash(floor(cell / 4.0));
            float off = level * 1.12 - h;
            if (off < 0.0) discard;
            // Lit where it has just got to, dark behind that.
            float fresh = (1.0 - smoothstep(0.0, 0.12, off)) * (1.0 - 0.75 * calm);
            float line = step(8.0, mod(gl_FragCoord.x, 9.0)) + step(8.0, mod(gl_FragCoord.y, 9.0));
            vec3 c = mix(cInk, cB, 0.25 + 0.3 * min(1.0, line));
            gl_FragColor = vec4(mix(c, cA, fresh), 1.0);
          }`,
      }),
    );
    mesh.frustumCulled = false;
    this.scene.add(mesh);
  }

  /** Whether there is nothing to be seen but this. */
  get complete(): boolean {
    return this.uniforms.level.value >= 1;
  }

  /** Covers everything at once. */
  fill(): void {
    this.uniforms.level.value = 1;
  }

  /** Towards covering everything, or away from it. */
  update(dt: number, cover: boolean, calm: boolean, plain: boolean): void {
    const { level } = this.uniforms;
    level.value = cover ? Math.min(1, level.value + dt / OUT) : Math.max(0, level.value - dt / IN);
    this.uniforms.calm.value = calm ? 1 : 0;
    this.uniforms.plain.value = plain ? 1 : 0;
  }

  /** Has its shader compiled, long before there is anything to see of it. */
  prepare(renderer: THREE.WebGLRenderer): void {
    renderer.compile(this.scene, this.camera);
  }

  render(renderer: THREE.WebGLRenderer): void {
    if (this.uniforms.level.value > 0) renderer.render(this.scene, this.camera);
  }
}
