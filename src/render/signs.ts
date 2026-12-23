import * as THREE from 'three';
import { add, cross, mul, UP, type V3 } from './geometry';
import { PAL } from './palette';

const SIZE = 1024;
const SIGN_W = 512;
const SIGN_H = 128;
const BILLBOARD_H = 384;

export const cssHex = (hex: number) => `#${hex.toString(16).padStart(6, '0')}`;

/** Every sign a theme has, which share one texture. */
export interface SignAtlas {
  /** Neon name boards, four times as wide as high. Ten at the most. */
  signs: readonly (readonly [text: string, frame: number, ink: number])[];
  /** Paints one large picture, 8:3, for the sign called `BILLBOARD`. */
  billboard?(g: CanvasRenderingContext2D, width: number, height: number): void;
}

/** The name of the large picture. The others go by their text. */
export const BILLBOARD = 'billboard';
const MAX_SIGNS = (2 * (SIZE - BILLBOARD_H)) / SIGN_H;

/** [u0, v0, u1, v1] with v up. */
function region({ signs }: SignAtlas, name: string): [number, number, number, number] {
  if (name === BILLBOARD) return [0, 1 - BILLBOARD_H / SIZE, 1, 1];
  const i = signs.findIndex(([text]) => text === name);
  if (i < 0) throw new Error(`No sign says "${name}"`);
  const x = (i % 2) * SIGN_W;
  const y = BILLBOARD_H + Math.floor(i / 2) * SIGN_H;
  return [x / SIZE, 1 - (y + SIGN_H) / SIZE, (x + SIGN_W) / SIZE, 1 - y / SIZE];
}

function drawAtlas({ signs, billboard }: SignAtlas): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const g = canvas.getContext('2d')!;
  billboard?.(g, SIZE, BILLBOARD_H);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  signs.forEach(([text, frame, ink], i) => {
    const x = (i % 2) * SIGN_W;
    const y = BILLBOARD_H + Math.floor(i / 2) * SIGN_H;
    g.fillStyle = cssHex(PAL.ink);
    g.fillRect(x, y, SIGN_W, SIGN_H);
    g.strokeStyle = cssHex(frame);
    g.lineWidth = 10;
    g.strokeRect(x + 9, y + 9, SIGN_W - 18, SIGN_H - 18);
    g.font = 'italic 900 82px "Arial Black", Impact, sans-serif';
    g.lineWidth = 14;
    g.strokeText(text, x + SIGN_W / 2, y + SIGN_H / 2 + 4, SIGN_W - 64);
    g.fillStyle = cssHex(ink);
    g.fillText(text, x + SIGN_W / 2, y + SIGN_H / 2 + 4, SIGN_W - 64);
  });
  return canvas;
}

/** Every sign on the track in one mesh, sharing one generated texture. */
export class SignBuilder {
  private pos: number[] = [];
  private uv: number[] = [];

  constructor(private atlas: SignAtlas) {
    if (atlas.signs.length > MAX_SIGNS) throw new Error(`There is room for ${MAX_SIGNS} signs`);
  }

  /** `facing` is the horizontal unit direction the sign looks towards. `blade` turns the text to run upwards. */
  add(name: string, centre: V3, facing: V3, width: number, height: number, blade = false): void {
    const right = mul(cross(UP, facing), width / 2);
    const up = mul(UP, height / 2);
    const tl = add(centre, add(mul(right, -1), up));
    const tr = add(centre, add(right, up));
    const bl = add(centre, add(mul(right, -1), mul(up, -1)));
    const br = add(centre, add(right, mul(up, -1)));
    this.pos.push(...tl, ...bl, ...br, ...tl, ...br, ...tr);
    const [u0, v0, u1, v1] = region(this.atlas, name);
    if (blade) this.uv.push(u1, v1, u0, v1, u0, v0, u1, v1, u0, v0, u1, v0);
    else this.uv.push(u0, v1, u0, v0, u1, v0, u0, v1, u1, v0, u1, v1);
  }

  build(): THREE.Mesh {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.uv), 2));
    const map = new THREE.CanvasTexture(drawAtlas(this.atlas));
    map.magFilter = THREE.NearestFilter;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map }));
  }
}
