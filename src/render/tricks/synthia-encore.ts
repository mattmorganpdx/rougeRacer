import * as THREE from 'three';
import type { Racer } from '../../race/racers';
import { carModel } from '../car-models';
import { PAL } from '../palette';
import { stand } from './kit';
import type { TrickLook } from './types';

/** Where the two of them get to, in metres ahead of the car and to its right, and the seconds they take. */
const SPOTS = [[7, -3.4], [11, 3.4]] as const;
const PART = 0.5;
/** Seconds they take to fade away at the end. */
const FADE = 0.5;

/** Light in the shape of something, with lines through it. */
export const hologram = () => {
  const uniforms = { time: { value: 0 }, level: { value: 1 }, tint: { value: new THREE.Color(PAL.cyan) }, warm: { value: new THREE.Color(PAL.hotPink) } };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexColors: true,
    transparent: true,
    vertexShader: `
      varying vec3 vColor;
      varying vec3 vWorld;
      void main() {
        vColor = color;
        vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: `
      varying vec3 vColor;
      varying vec3 vWorld;
      uniform float time, level;
      uniform vec3 tint, warm;
      void main() {
        float scan = step(0.35, fract(vWorld.y * 5.0 - time * 1.5));
        float bright = dot(vColor, vec3(0.4, 0.4, 0.2));
        vec3 c = mix(tint, warm, step(0.82, fract(vWorld.y * 1.1 - time * 0.5)));
        gl_FragColor = vec4(c * (0.45 + 0.75 * bright), level * mix(0.25, 0.85, scan));
      }`,
  });
  return { uniforms, material };
};

/** Two of the same car, made of light. Whatever was after the real one takes its pick. */
export function synthiaEncore(culprit: Readonly<Racer> | undefined, duration: number): TrickLook {
  const root = new THREE.Group();
  const { uniforms, material } = hologram();
  const shell = culprit && carModel(culprit.driver.car.body).shell(culprit.driver.colors, culprit.driver.band);
  const ghosts = shell ? SPOTS.map(() => new THREE.Mesh(shell, material)) : [];
  for (const ghost of ghosts) {
    ghost.frustumCulled = false;
    root.add(ghost);
  }

  return {
    root,
    free: true,
    update({ time: age, s, lateral }, { track, time }) {
      uniforms.time.value = time;
      uniforms.level.value = Math.min(1, Math.max(0, (duration - age) / FADE));
      const out = 1 - (1 - Math.min(1, age / PART)) ** 2;
      ghosts.forEach((ghost, i) => {
        const [ahead, right] = SPOTS[i];
        const c = track.sampleAt(s + ahead * out);
        const most = c.width / 2 - 1.4;
        stand(ghost, c, Math.min(most, Math.max(-most, lateral + right * out)));
      });
    },
  };
}
