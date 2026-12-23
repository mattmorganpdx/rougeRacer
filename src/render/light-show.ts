import * as THREE from 'three';
import { smoothstep } from './field';

/**
 * How bright the sky behind SYNTHIA's lights is, by the colour of the haze: 0 up to dusk, 1 in full daylight. Light added
 * to a bright picture only washes it out, so the more glare there is, the more her lights cover what is behind them.
 */
export function glareOf(fog: number): number {
  const [r, g, b] = [fog >> 16, (fog >> 8) & 255, fog & 255];
  return smoothstep(0.6, 0.85, (0.3 * r + 0.59 * g + 0.11 * b) / 255);
}

/** For materials whose shader puts out light in `rgb` and in `a` how much of the background it covers: at 0 it is additive. */
export const OVER_GLARE = {
  blending: THREE.CustomBlending,
  blendEquation: THREE.AddEquation,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
} as const;
