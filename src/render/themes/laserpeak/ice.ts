import * as THREE from 'three';
import type { V3 } from '../../geometry';
import type { Fog } from '../../sky';
import type { Hour } from './palette';

const color = (hex: number) => ({ value: new THREE.Color(hex) });

/** The frozen lake: a disc of blue ice with cracks through it and the moon lying on it. Nothing in it moves. */
export function buildIce({ deep, pale, crack, glint }: Hour['ice'], centre: V3, radius: number, moon: V3, fog: Fog): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 40).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms: {
        moon: { value: new THREE.Vector2(moon[0], moon[2]).normalize() },
        cDeep: color(deep),
        cPale: color(pale),
        cCrack: color(crack),
        cGlint: color(glint),
        cFog: color(fog.color),
      },
      vertexShader: `
        varying vec3 vWorld;
        void main() {
          vec4 w = modelMatrix * vec4(position, 1.0);
          vWorld = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: `
        varying vec3 vWorld;
        uniform vec2 moon;
        uniform vec3 cDeep, cPale, cCrack, cGlint, cFog;
        vec2 hash2(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
        // Plates of ice: x is how far this is from the nearest crack, y the shade of the plate.
        vec2 plates(vec2 p) {
          vec2 cell = floor(p), f = fract(p);
          float d1 = 9.0, d2 = 9.0, shade = 0.0;
          for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
            vec2 g = vec2(float(i), float(j));
            vec2 h = hash2(cell + g);
            float d = length(g + h - f);
            if (d < d1) { d2 = d1; d1 = d; shade = h.x; } else if (d < d2) d2 = d;
          }
          return vec2(d2 - d1, shade);
        }
        void main() {
          vec2 toP = vWorld.xz - cameraPosition.xz;
          float dist = length(toP);
          vec2 plate = plates(vWorld.xz / 26.0);
          float path = smoothstep(0.9, 0.998, dot(toP / max(dist, 1.0), moon));
          vec3 c = mix(cDeep, cPale, 0.15 + 0.55 * floor(plate.y * 4.0) / 3.0);
          c = mix(c, cGlint, path * (0.25 + 0.55 * step(0.45, plate.y)));
          float width = 0.03 + dist * 0.0004;
          c = mix(c, cCrack, (1.0 - step(width, plate.x)) * (1.0 - smoothstep(90.0, 320.0, dist)) * 0.75);
          gl_FragColor = vec4(mix(c, cFog, smoothstep(${fog.near.toFixed(1)}, ${fog.far.toFixed(1)}, dist)), 1.0);
        }`,
    }),
  );
  mesh.position.set(...centre);
  return mesh;
}
