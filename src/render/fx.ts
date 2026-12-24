import * as THREE from 'three';
import { OVER_GLARE } from './light-show';
import { PLAYER_SLOTS, RIVAL_SLOTS, SlotRing } from './fx-budget';
import { PAL } from './palette';
import type { Detail } from './quality';

const MAX = PLAYER_SLOTS + RIVAL_SLOTS;

export type ParticleKind = 'smoke' | 'star' | 'spark';
/** Whose share of the pool a particle comes out of. */
export type ParticleShare = 'player' | 'rivals';
const KIND: Record<ParticleKind, number> = { smoke: 0, star: 1, spark: 2 };

const STAR_GLSL = `
  // > 0 inside a five-pointed star of radius r.
  float starShape(vec2 p, float r) {
    const float SEG = 1.2566371;
    float a = abs(mod(atan(p.x, p.y) + SEG * 0.5, SEG) - SEG * 0.5);
    vec2 q = length(p) * vec2(cos(a), sin(a));
    vec2 A = vec2(r, 0.0);
    vec2 e = 0.45 * r * vec2(cos(SEG * 0.5), sin(SEG * 0.5)) - A;
    vec2 w = q - A;
    return e.x * w.y - e.y * w.x;
  }`;

/** One pool of world-space point sprites. Fades by ordered dither, so nothing needs sorting or blending. */
export class Particles {
  readonly points: THREE.Points;
  private rings: Record<ParticleShare, SlotRing> = {
    player: new SlotRing(0, PLAYER_SLOTS),
    rivals: new SlotRing(PLAYER_SLOTS, RIVAL_SLOTS),
  };
  private pos = new Float32Array(MAX * 3);
  private vel = new Float32Array(MAX * 3);
  private color = new Float32Array(MAX * 3);
  /** x = age 0..1, y = size in metres, z = kind */
  private info = new Float32Array(MAX * 3);
  private life = new Float32Array(MAX).fill(1);
  private uniforms = { scale: { value: 1 } };
  private tint = new THREE.Color();

  constructor() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('tint', new THREE.BufferAttribute(this.color, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('info', new THREE.BufferAttribute(this.info, 3).setUsage(THREE.DynamicDrawUsage));
    this.points = new THREE.Points(
      geo,
      new THREE.ShaderMaterial({
        uniforms: this.uniforms,
        vertexShader: `
          attribute vec3 tint, info;
          varying vec3 vTint, vInfo;
          uniform float scale;
          void main() {
            vTint = tint;
            vInfo = info;
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            gl_Position = projectionMatrix * mv;
            gl_PointSize = info.x >= 1.0 ? 0.0 : max(1.0, info.y * scale / max(0.1, -mv.z));
            // A star that flies into the lens would light up the whole picture. This is a sixth of its height.
            if (info.z > 0.5) gl_PointSize = min(gl_PointSize, scale * 0.2);
            if (info.z > 1.5) gl_PointSize = min(gl_PointSize, 6.0);
            if (info.x >= 1.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          }`,
        fragmentShader: `
          varying vec3 vTint, vInfo;
          ${STAR_GLSL}
          float bayer(vec2 p) {
            vec2 a = mod(floor(p), 2.0), b = mod(floor(p * 0.5), 2.0);
            float lo = a.x * 2.0 + a.y * 3.0 - 4.0 * a.x * a.y;
            float hi = b.x * 2.0 + b.y * 3.0 - 4.0 * b.x * b.y;
            return (lo * 4.0 + hi + 0.5) / 16.0;
          }
          void main() {
            vec2 p = gl_PointCoord * 2.0 - 1.0;
            p.y = -p.y;
            float fade = 1.0 - vInfo.x;
            vec3 c = vTint;
            if (vInfo.z < 0.5) {
              float r = length(p);
              if (r > 1.0 || fade * 1.25 * (1.15 - r * 0.6) < bayer(gl_FragCoord.xy)) discard;
              c *= 0.82 + 0.24 * step(0.0, p.y + p.x * 0.4);
            } else if (vInfo.z < 1.5) {
              float t = vInfo.x * 5.0;
              if (starShape(mat2(cos(t), -sin(t), sin(t), cos(t)) * p, 1.0) < 0.0) discard;
              if (fade * 2.5 < bayer(gl_FragCoord.xy)) discard;
              c = mix(c, vec3(1.0), step(0.0, starShape(p, 0.45)) * 0.7);
            }
            gl_FragColor = vec4(c, 1.0);
          }`,
      }),
    );
    this.points.frustumCulled = false;
    this.info.fill(1);
  }

  spawn(share: ParticleShare, kind: ParticleKind, at: THREE.Vector3, v: THREE.Vector3, size: number, life: number, hex: number): void {
    const i = this.rings[share].take();
    this.pos.set([at.x, at.y, at.z], i * 3);
    this.vel.set([v.x, v.y, v.z], i * 3);
    this.tint.setHex(hex);
    this.color.set([this.tint.r, this.tint.g, this.tint.b], i * 3);
    this.info.set([0, size, KIND[kind]], i * 3);
    this.life[i] = life;
  }

  clear(): void {
    this.life.fill(1);
    for (let i = 0; i < MAX; i++) this.info[i * 3] = 1;
  }

  /** `scale` is the pixel height of a 1 m object at 1 m. */
  update(dt: number, scale: number): void {
    this.uniforms.scale.value = scale;
    for (let i = 0; i < MAX; i++) {
      const o = i * 3;
      if (this.info[o] >= 1) continue;
      this.info[o] = Math.min(1, this.info[o] + dt / this.life[i]);
      const kind = this.info[o + 2];
      if (kind === KIND.smoke) {
        this.info[o + 1] += dt * 1.8;
        const drag = Math.exp(-2.2 * dt);
        this.vel[o] *= drag;
        this.vel[o + 2] *= drag;
      } else if (kind === KIND.spark) {
        this.vel[o + 1] -= 16 * dt;
      }
      for (let k = 0; k < 3; k++) this.pos[o + k] += this.vel[o + k] * dt;
    }
    for (const name of ['position', 'tint', 'info']) this.points.geometry.attributes[name].needsUpdate = true;
  }
}

/** Full-screen pass of light: speed streaks near top speed, and the hologram star show during Showtime, and a searchlight in the eyes. */
export class Overlay {
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private uniforms = {
    time: { value: 0 },
    show: { value: 0 },
    burst: { value: 0 },
    rush: { value: 0 },
    glare: { value: 0 },
    dazzle: { value: 0 },
    calm: { value: 0 },
    streaks: { value: 1 },
    stars: { value: 12 },
    aspect: { value: 16 / 9 },
    cA: { value: new THREE.Color(PAL.hotPink) },
    cB: { value: new THREE.Color(PAL.cyan) },
    cC: { value: new THREE.Color(PAL.yellow) },
  };

  constructor() {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        uniforms: this.uniforms,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        ...OVER_GLARE,
        vertexShader: `
          varying vec2 vP;
          void main() { vP = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
        fragmentShader: `
          varying vec2 vP;
          uniform float time, show, burst, rush, aspect, glare, dazzle, calm, streaks, stars;
          uniform vec3 cA, cB, cC;
          ${STAR_GLSL}
          float hash(float n) { return fract(sin(n * 91.345) * 47453.5453); }
          vec3 pick(float h) { return h < 0.33 ? cA : (h < 0.66 ? cB : cC); }
          void main() {
            // Centred on the vanishing point, a little above the middle of the screen.
            vec2 p = vec2(vP.x * aspect, vP.y - 0.12);
            float r = length(p);
            // Nothing that comes and goes: a steady light round the edge for Showtime, and no streaks.
            if (calm > 0.5) {
              vec3 glow = mix(cA, cB, 0.5 + 0.5 * vP.x) * smoothstep(0.7, 1.9, r) * 0.42 * show;
              glow += vec3(1.0, 0.94, 0.7) * dazzle * mix(0.62, 0.2, smoothstep(0.1, 1.5, length(vec2(p.x, p.y - 0.3))));
              gl_FragColor = vec4(glow, glare * 0.9 * min(1.0, max(glow.r, max(glow.g, glow.b))));
              return;
            }
            float ang = atan(p.y, p.x) / 6.2831853 + 0.5;
            vec3 c = vec3(0.0);

            float id = floor(ang * 150.0);
            float h = hash(id);
            float dash = fract(r * 0.55 - time * (1.6 + h * 1.5) + h * 7.0);
            float streak = step(0.74, h) * step(dash, 0.3) * smoothstep(0.62, 1.15, r);
            c += mix(vec3(1.0), pick(hash(id + 3.0)), 0.25 + 0.6 * show) * streak * (rush * 0.3 + show * 0.8) * streaks;

            if (show > 0.001) {
              for (int i = 0; i < 12; i++) {
                float n = float(i);
                if (n >= stars) break;
                float t = fract(time * (0.55 + 0.35 * hash(n + 0.5)) + hash(n));
                float lap = floor(time * (0.55 + 0.35 * hash(n + 0.5)) + hash(n));
                float a = 6.2831853 * hash(n * 7.1 + lap);
                vec2 q = p - vec2(cos(a), sin(a)) * (0.3 + t * t * 1.9);
                float spin = time * 2.0 + n;
                q = mat2(cos(spin), -sin(spin), sin(spin), cos(spin)) * q;
                float size = 0.03 + 0.15 * t;
                float edge = step(0.0, starShape(q, size)) - 0.65 * step(0.0, starShape(q, size * 0.62));
                c += pick(hash(n + 1.7)) * edge * show * smoothstep(0.0, 0.2, t);
              }
              float edgeGlow = smoothstep(0.75, 1.7, r);
              c += mix(cA, cB, 0.5 + 0.5 * sin(time * 5.0 + ang * 12.0)) * edgeGlow * 0.36 * show;
              c *= 0.8 + 0.2 * step(1.0, mod(gl_FragCoord.y, 3.0));
            }
            // The opening flash: one giant star ring racing outwards.
            if (burst > 0.001) {
              float R = (1.0 - burst) * 4.5 + 0.1;
              float ring = step(0.0, starShape(p, R)) - step(0.0, starShape(p, R * 0.8));
              c += mix(cC, vec3(1.0), burst) * ring * min(1.0, burst * 2.0) + vec3(1.0, 0.8, 0.95) * burst * burst * 0.6 * (1.0 - 0.75 * glare);
            }
            // In a searchlight: everything but the edges goes pale, with rays coming in from the top.
            if (dazzle > 0.001) {
              float rays = 0.8 + 0.2 * sin(atan(vP.x * aspect - 0.4, 1.6 - vP.y) * 34.0);
              c += vec3(1.0, 0.94, 0.7) * dazzle * rays * mix(0.62, 0.2, smoothstep(0.1, 1.5, length(vec2(p.x, p.y - 0.3))));
            }
            gl_FragColor = vec4(c, glare * 0.9 * min(1.0, max(c.r, max(c.g, c.b))));
          }`,
      }),
    );
    mesh.frustumCulled = false;
    this.scene.add(mesh);
  }

  /** See `glareOf`. */
  setGlare(glare: number): void {
    this.uniforms.glare.value = glare;
  }

  /** How much of it there is. */
  setDetail({ streaks, stars }: Pick<Detail, 'streaks' | 'stars'>): void {
    this.uniforms.streaks.value = streaks ? 1 : 0;
    this.uniforms.stars.value = stars;
  }

  burst(): void {
    this.uniforms.burst.value = 1;
  }

  clear(): void {
    this.uniforms.burst.value = 0;
  }

  /** `dazzle` is how blinded the player is, 0..1. `calm` as in `Options.reducedFlashing`. */
  update(time: number, dt: number, show: number, rush: number, aspect: number, dazzle = 0, calm = false): void {
    const u = this.uniforms;
    u.calm.value = calm ? 1 : 0;
    u.dazzle.value = dazzle;
    u.time.value = time;
    u.show.value = show;
    u.rush.value = rush;
    u.aspect.value = aspect;
    u.burst.value = Math.max(0, u.burst.value - dt * 1.6);
  }

  /** Has its shader compiled, long before there is anything to see of it. */
  prepare(renderer: THREE.WebGLRenderer): void {
    renderer.compile(this.scene, this.camera);
  }

  render(renderer: THREE.WebGLRenderer): void {
    const u = this.uniforms;
    if (u.show.value < 0.001 && (u.rush.value < 0.001 || !u.streaks.value) && u.dazzle.value < 0.001 && u.burst.value <= 0) return;
    renderer.render(this.scene, this.camera);
  }
}
