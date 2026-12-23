import * as THREE from 'three';
import { GeoBuilder, rng, scaleHex, type V3 } from './geometry';

/** How far things are when the haze begins to take them, and when it has them altogether. */
export interface Fog {
  color: number;
  near: number;
  far: number;
}

export interface SkyLook {
  /** From overhead down to the horizon, which goes from `horizon` below the sun to the colour of the fog opposite. */
  top: number;
  mid: number;
  low: number;
  horizon: number;
  fog: number;
  /** The disc, from its top to its foot. */
  sun: readonly [number, number];
  /** Of the disc, as the slope from its middle to its rim. */
  sunSize: number;
  /** Whether the disc is sliced into bars towards its foot. */
  bars: boolean;
  /** Light added round it, red, green and blue. */
  glow: V3;
  /** Strength of the stars and of the cloud bars, 0..1. */
  stars: number;
  clouds: number;
  /** Peaks on the horizon. */
  mountains?: number;
}

const color = (hex: number) => ({ value: new THREE.Color(hex) });

/** A gradient with a big sun or moon, cloud bars and twinkling stars. Follows the camera. */
export class Sky {
  readonly group = new THREE.Group();
  private uniforms;

  /** `sun` is the unit direction towards the disc. The mountains leave a gap below it where there is sea. */
  constructor(look: SkyLook, sun: V3, hasSea: boolean) {
    this.uniforms = {
      time: { value: 0 },
      sun: { value: new THREE.Vector3(...sun) },
      cTop: color(look.top),
      cMid: color(look.mid),
      cLow: color(look.low),
      cHorizon: color(look.horizon),
      cFog: color(look.fog),
      cSunTop: color(look.sun[0]),
      cSunBottom: color(look.sun[1]),
      glow: { value: new THREE.Vector3(...look.glow) },
      size: { value: look.sunSize },
      barred: { value: look.bars ? 1 : 0 },
      stars: { value: look.stars },
      clouds: { value: look.clouds },
    };
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(1500, 24, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        depthTest: false,
        uniforms: this.uniforms,
        vertexShader: `
          varying vec3 vDir;
          void main() {
            vDir = position;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: `
          varying vec3 vDir;
          uniform float time, size, barred, stars, clouds;
          uniform vec3 sun, glow, cTop, cMid, cLow, cHorizon, cFog, cSunTop, cSunBottom;
          float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float noise(vec2 p) {
            vec2 i = floor(p), f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
          }
          void main() {
            vec3 d = normalize(vDir);
            float dither = (mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) - 0.5) * 0.02;
            float h = floor((max(d.y, 0.0) + dither) * 42.0) / 42.0;
            vec2 flatSun = normalize(sun.xz);
            float toSun = dot(normalize(d.xz + 1e-5), flatSun) * 0.5 + 0.5;
            vec3 horizon = mix(cFog, cHorizon, smoothstep(0.55, 1.0, toSun));
            vec3 low = mix(mix(cFog, cMid, 0.35), cLow, smoothstep(0.3, 0.95, toSun));
            vec3 c = mix(horizon, low, smoothstep(0.0, 0.13, h));
            c = mix(c, cMid, smoothstep(0.1, 0.34, h));
            c = mix(c, cTop, smoothstep(0.3, 0.75, h));

            // Stars, upper sky only.
            vec2 sc = vec2(atan(d.x, d.z) * 46.0, d.y * 60.0);
            vec2 cell = floor(sc);
            float r = hash(cell);
            vec2 sp = abs(fract(sc) - 0.5);
            float twinkle = 0.55 + 0.45 * sin(time * 3.0 + r * 60.0);
            float star = step(0.955, r) * step(min(sp.x, sp.y), 0.07) * step(max(sp.x, sp.y), 0.1 + 0.35 * twinkle);
            c = mix(c, vec3(1.0, 0.95, 1.0), star * stars * smoothstep(0.22, 0.4, d.y));

            // The sun: a disc sliced by widening bars towards its foot.
            vec3 right = normalize(vec3(flatSun.y, 0.0, -flatSun.x));
            float front = step(0.0, dot(d.xz, flatSun));
            vec2 p = vec2(dot(d, right), d.y - sun.y) / size;
            float dist = length(p);
            c += glow * front * smoothstep(2.4, 0.9, dist);
            float v = p.y * 0.5 + 0.5;
            float bars = max(1.0 - barred, step(0.62 - v, abs(fract(v * 7.0) - 0.5) * 1.5));
            c = mix(c, mix(cSunBottom, cSunTop, smoothstep(0.1, 0.8, v)), front * step(dist, 1.0) * bars);

            // Long flat cloud bars.
            float az = atan(d.x, d.z);
            float band = noise(vec2(az * 5.0 + time * 0.004, floor(d.y * 60.0) * 0.55));
            float cloud = step(0.66, band) * smoothstep(0.03, 0.07, d.y) * (1.0 - smoothstep(0.24, 0.32, d.y));
            c = mix(c, mix(cMid, cLow, 0.45 + 0.55 * toSun), cloud * clouds);
            gl_FragColor = vec4(c, 1.0);
          }`,
      }),
    );
    dome.renderOrder = -10;
    dome.frustumCulled = false;
    this.group.add(dome);
    if (look.mountains !== undefined) this.group.add(this.mountains(look.mountains, sun, hasSea));
  }

  /** Far silhouettes on the horizon; left open where the sea is. */
  private mountains(tone: number, sun: V3, hasSea: boolean): THREE.Mesh {
    const g = new GeoBuilder();
    const rand = rng(77);
    const seaAz = Math.atan2(sun[0], sun[2]);
    const N = 90;
    const at = (az: number, y: number): V3 => [Math.sin(az) * 1300, y, Math.cos(az) * 1300];
    let h0 = hasSea ? 0 : 60;
    for (let i = 0; i < N; i++) {
      const az = seaAz + (i / N) * Math.PI * 2;
      const next = seaAz + ((i + 1) / N) * Math.PI * 2;
      const off = Math.min(i, N - i) / N;
      const h1 = hasSea && off < 0.2 ? 0 : 30 + rand() * 120 * Math.min(1, off * 3);
      if (h0 || h1) {
        g.quad(at(az, -60), at(next, -60), at(next, h1), at(az, h0), scaleHex(tone, i % 2 ? 0.86 : 0.98));
      }
      h0 = h1;
    }
    const mesh = new THREE.Mesh(
      g.build(),
      new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide, depthWrite: false, depthTest: false }),
    );
    mesh.renderOrder = -9;
    mesh.frustumCulled = false;
    return mesh;
  }

  /** `sunHeight` is the y of a unit vector towards the sun. */
  update(time: number, camera: THREE.Camera, sunHeight: number): void {
    this.uniforms.time.value = time;
    this.uniforms.sun.value.y = sunHeight;
    this.group.position.copy(camera.position);
  }
}

export interface SeaLook {
  water: number;
  /** Mixed into the water, more with distance. */
  tint: number;
  /** The path of the sun or moon on the water. */
  glint: number;
  /** Of the sky, below the sun. */
  horizon: number;
  fog: Fog;
}

/** Flat sea with drifting glints and a broken sun path. */
export class Sea {
  readonly mesh: THREE.Mesh;
  private uniforms;

  constructor({ water, tint, glint, horizon, fog }: SeaLook, level: number, centre: { x: number; z: number }, sun: V3) {
    this.uniforms = {
      time: { value: 0 },
      sun: { value: new THREE.Vector2(sun[0], sun[2]).normalize() },
      cSea: color(water),
      cGlint: color(glint),
      cTint: color(tint),
      cFog: color(fog.color),
      cHorizon: color(horizon),
    };
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        uniforms: this.uniforms,
        vertexShader: `
          varying vec3 vWorld;
          void main() {
            vec4 w = modelMatrix * vec4(position, 1.0);
            vWorld = w.xyz;
            gl_Position = projectionMatrix * viewMatrix * w;
          }`,
        fragmentShader: `
          varying vec3 vWorld;
          uniform float time;
          uniform vec2 sun;
          uniform vec3 cSea, cGlint, cTint, cFog, cHorizon;
          float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          void main() {
            vec2 toP = vWorld.xz - cameraPosition.xz;
            float dist = length(toP);
            vec2 dir = toP / max(dist, 1.0);
            // Dash cells run across the sun direction and grow with distance so they never alias.
            float cell = exp2(floor(log2(max(dist, 24.0) / 24.0)));
            vec2 uv = vec2(dot(vWorld.xz, vec2(sun.y, -sun.x)) / 7.0, dot(vWorld.xz, sun) / 2.2) / cell;
            float h = hash(floor(uv + vec2(floor(uv.y) * 0.37, 0.0)));
            float wave = 0.5 + 0.5 * sin(time * 1.6 + h * 40.0);
            float path = smoothstep(0.93, 0.998, dot(dir, sun));
            vec3 c = mix(cSea, cTint, 0.12 + 0.2 * smoothstep(60.0, 500.0, dist));
            c = mix(c, cTint, step(0.9, h) * wave * 0.5);
            c = mix(c, cGlint, step(1.0 - path * 0.62, h * (0.75 + 0.25 * wave)));
            vec3 haze = mix(cFog, cHorizon, smoothstep(0.55, 1.0, dot(dir, sun) * 0.5 + 0.5));
            gl_FragColor = vec4(mix(c, haze, smoothstep(${fog.near.toFixed(1)}, ${(fog.far * 1.7).toFixed(1)}, dist)), 1.0);
          }`,
      }),
    );
    this.mesh.position.set(centre.x, level, centre.z);
  }

  update(time: number): void {
    this.uniforms.time.value = time;
  }
}
