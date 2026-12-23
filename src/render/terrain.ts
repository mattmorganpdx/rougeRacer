import * as THREE from 'three';
import { type Ground, smoothstep, type TrackField } from './field';
import type { Bake, V3 } from './geometry';
import type { Steps } from './steps';

const TERRAIN_CELL = 16;
const TERRAIN_MARGIN = 620;
const FLOOR_SIZE = 6800;

export interface TerrainLook {
  /** Colour of the ground. `near` is 1 beside the road and 0 from 150 m off. */
  tint(ground: Ground, near: number): number;
  light: Omit<Bake, 'sky'>;
  /** Glowing lines on the ground, 32 m apart. */
  grid?: { color: number; strength(ground: Ground, near: number): number };
}

/** Heightfield under and around the lap. */
export function* buildTerrain(field: TrackField, { tint, light: { from: sun, ambient, direct }, grid: lines }: TerrainLook): Steps<THREE.Mesh> {
  const S = field.track.samples;
  const xs = S.map((c) => c.pos.x);
  const zs = S.map((c) => c.pos.z);
  const x0 = Math.min(...xs) - TERRAIN_MARGIN;
  const z0 = Math.min(...zs) - TERRAIN_MARGIN;
  const nx = Math.ceil((Math.max(...xs) + TERRAIN_MARGIN - x0) / TERRAIN_CELL);
  const nz = Math.ceil((Math.max(...zs) + TERRAIN_MARGIN - z0) / TERRAIN_CELL);
  const row = nx + 1;

  const pos = new Float32Array(row * (nz + 1) * 3);
  const col = new Uint8Array(row * (nz + 1) * 3);
  const grid = new Float32Array(row * (nz + 1));
  const tints: number[] = [];
  for (let j = 0; j <= nz; j++) {
    for (let i = 0; i <= nx; i++) {
      const k = j * row + i;
      const [x, z] = [x0 + i * TERRAIN_CELL, z0 + j * TERRAIN_CELL];
      const g = field.ground(x, z);
      pos.set([x, g.y, z], k * 3);
      const near = 1 - smoothstep(60, 150, g.distance);
      tints.push(tint(g, near));
      grid[k] = lines?.strength(g, near) ?? 0;
    }
    yield;
  }
  const at = (i: number, j: number) => pos[(Math.max(0, Math.min(nz, j)) * row + Math.max(0, Math.min(nx, i))) * 3 + 1];
  for (let j = 0; j <= nz; j++) {
    for (let i = 0; i <= nx; i++) {
      const k = j * row + i;
      const n: V3 = [at(i - 1, j) - at(i + 1, j), 2 * TERRAIN_CELL, at(i, j - 1) - at(i, j + 1)];
      const len = Math.hypot(...n);
      const d = Math.max(0, (n[0] * sun[0] + n[1] * sun[1] + n[2] * sun[2]) / len);
      const c = tints[k];
      col[k * 3] = Math.min(255, ((c >> 16) & 255) * (ambient[0] + direct[0] * d));
      col[k * 3 + 1] = Math.min(255, ((c >> 8) & 255) * (ambient[1] + direct[1] * d));
      col[k * 3 + 2] = Math.min(255, (c & 255) * (ambient[2] + direct[2] * d));
    }
    if (j % 16 === 0) yield;
  }
  const index = new Uint32Array(nx * nz * 6);
  let o = 0;
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const k = j * row + i;
      index.set([k, k + row, k + 1, k + 1, k + row, k + row + 1], o);
      o += 6;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3, true));
  geo.setAttribute('grid', new THREE.BufferAttribute(grid, 1));
  geo.setIndex(new THREE.BufferAttribute(index, 1));

  const mat = new THREE.MeshBasicMaterial({ vertexColors: true });
  if (!lines) return new THREE.Mesh(geo, mat);
  const gridColor = { value: new THREE.Color(lines.color) };
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.gridColor = gridColor;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float grid;\nvarying vec3 vGrid;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGrid = vec3(position.xz / 32.0, grid);');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGrid;\nuniform vec3 gridColor;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 gw = fwidth(vGrid.xy);
        vec2 gl = abs(fract(vGrid.xy - 0.5) - 0.5) / max(gw, vec2(0.012));
        float gLine = (1.0 - min(min(gl.x, gl.y), 1.0)) * (1.0 - smoothstep(0.12, 0.4, max(gw.x, gw.y)));
        diffuseColor.rgb = mix(diffuseColor.rgb, gridColor, gLine * vGrid.z * 0.8);`,
      );
  };
  return new THREE.Mesh(geo, mat);
}

/** Far plane under everything so gaps past the terrain edge read as haze. */
export function buildFloor(y: number, centre: { x: number; z: number }, color: number): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(FLOOR_SIZE, FLOOR_SIZE).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color }),
  );
  mesh.position.set(centre.x, y, centre.z);
  return mesh;
}
