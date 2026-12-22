import * as THREE from 'three';
import { PAL } from './palette';
import { add, cross, mul, UP, type V3 } from './geometry';

const SIZE = 1024;
const SIGN_W = 512;
const SIGN_H = 128;
const BILLBOARD_H = 384;

const css = (hex: number) => `#${hex.toString(16).padStart(6, '0')}`;

const SIGNS = [
  ['GLAMOUR PRIX', PAL.hotPink, PAL.yellow],
  ['LUMIGRAMS', PAL.violet, PAL.white],
  ['PIER ARCADE', PAL.cyan, PAL.hotPink],
  ['HOT WAX', PAL.orange, PAL.yellow],
  ['ROLLERAMA', PAL.hotPink, PAL.cyan],
  ['STAR DINER', PAL.yellow, PAL.pink],
  ['SYNTH CITY', PAL.cyan, PAL.white],
  ['LIP GLOSS', PAL.pink, PAL.white],
  ['HOTEL NOVA', PAL.mint, PAL.yellow],
  ['STARBRIGHT', PAL.violet, PAL.yellow],
] as const;

export type SignName = (typeof SIGNS)[number][0] | 'billboard';

/** Signs that suit a city wall; the others belong to a landmark. */
export const CITY_SIGNS: SignName[] = ['HOT WAX', 'ROLLERAMA', 'STAR DINER', 'SYNTH CITY', 'LIP GLOSS', 'HOTEL NOVA', 'LUMIGRAMS'];

/** [u0, v0, u1, v1] with v up. */
function region(name: SignName): [number, number, number, number] {
  if (name === 'billboard') return [0, 1 - BILLBOARD_H / SIZE, 1, 1];
  const i = SIGNS.findIndex((s) => s[0] === name);
  const x = (i % 2) * SIGN_W;
  const y = BILLBOARD_H + Math.floor(i / 2) * SIGN_H;
  return [x / SIZE, 1 - (y + SIGN_H) / SIZE, (x + SIGN_W) / SIZE, 1 - y / SIZE];
}

function starPath(g: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const k = i % 2 ? r * 0.45 : r;
    g.lineTo(x + Math.sin(a) * k, y - Math.cos(a) * k);
  }
  g.closePath();
}

function drawBillboard(g: CanvasRenderingContext2D): void {
  const sky = g.createLinearGradient(0, 0, 0, BILLBOARD_H);
  sky.addColorStop(0, css(PAL.violet));
  sky.addColorStop(0.55, css(PAL.hotPink));
  sky.addColorStop(1, css(PAL.yellow));
  g.fillStyle = sky;
  g.fillRect(0, 0, SIZE, BILLBOARD_H);

  // Rays behind the singer.
  g.fillStyle = 'rgba(255,244,255,0.22)';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    g.beginPath();
    g.moveTo(215, 200);
    g.lineTo(215 + Math.cos(a) * 700, 200 + Math.sin(a) * 700);
    g.lineTo(215 + Math.cos(a + 0.2) * 700, 200 + Math.sin(a + 0.2) * 700);
    g.fill();
  }

  // Glim: a cloud of pink hair, sunglasses, a star clip.
  g.fillStyle = css(PAL.pink);
  for (const [x, y, r] of [[215, 130, 105], [125, 190, 80], [305, 190, 80], [115, 280, 72], [315, 280, 72]]) {
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = '#ffd0b8';
  g.beginPath();
  g.ellipse(215, 215, 68, 88, 0, 0, Math.PI * 2);
  g.fill();
  g.fillRect(190, 290, 50, 94);
  g.fillStyle = css(PAL.ink);
  g.fillRect(146, 178, 64, 38);
  g.fillRect(222, 178, 64, 38);
  g.fillRect(200, 184, 30, 10);
  g.fillStyle = css(PAL.cyan);
  g.fillRect(154, 184, 24, 10);
  g.fillRect(230, 184, 24, 10);
  g.fillStyle = css(PAL.hotPink);
  g.fillRect(190, 254, 50, 14);
  g.fillStyle = css(PAL.yellow);
  starPath(g, 300, 105, 44);
  g.fill();

  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const [text, y, size] of [['STARBRIGHT', 140, 108], ['RECORDS', 262, 108]] as const) {
    g.font = `italic 900 ${size}px "Arial Black", Impact, sans-serif`;
    g.fillStyle = css(PAL.ink);
    g.fillText(text, 712, y + 8, 580);
    g.fillStyle = css(PAL.white);
    g.fillText(text, 704, y, 580);
  }
}

function drawAtlas(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const g = canvas.getContext('2d')!;
  drawBillboard(g);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  SIGNS.forEach(([text, glow, ink], i) => {
    const x = (i % 2) * SIGN_W;
    const y = BILLBOARD_H + Math.floor(i / 2) * SIGN_H;
    g.fillStyle = css(PAL.ink);
    g.fillRect(x, y, SIGN_W, SIGN_H);
    g.strokeStyle = css(glow);
    g.lineWidth = 10;
    g.strokeRect(x + 9, y + 9, SIGN_W - 18, SIGN_H - 18);
    g.font = 'italic 900 82px "Arial Black", Impact, sans-serif';
    g.lineWidth = 14;
    g.strokeText(text, x + SIGN_W / 2, y + SIGN_H / 2 + 4, SIGN_W - 64);
    g.fillStyle = css(ink);
    g.fillText(text, x + SIGN_W / 2, y + SIGN_H / 2 + 4, SIGN_W - 64);
  });
  return canvas;
}

/** Every sign on the track in one mesh, sharing one generated texture. */
export class SignBuilder {
  private pos: number[] = [];
  private uv: number[] = [];

  /** `facing` is the horizontal unit direction the sign looks towards. `blade` turns the text to run upwards. */
  add(name: SignName, centre: V3, facing: V3, width: number, height: number, blade = false): void {
    const right = mul(cross(UP, facing), width / 2);
    const up = mul(UP, height / 2);
    const tl = add(centre, add(mul(right, -1), up));
    const tr = add(centre, add(right, up));
    const bl = add(centre, add(mul(right, -1), mul(up, -1)));
    const br = add(centre, add(right, mul(up, -1)));
    this.pos.push(...tl, ...bl, ...br, ...tl, ...br, ...tr);
    const [u0, v0, u1, v1] = region(name);
    if (blade) this.uv.push(u1, v1, u0, v1, u0, v0, u1, v1, u0, v0, u1, v0);
    else this.uv.push(u0, v1, u0, v0, u1, v0, u0, v1, u1, v0, u1, v1);
  }

  build(): THREE.Mesh {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.pos), 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.uv), 2));
    const map = new THREE.CanvasTexture(drawAtlas());
    map.magFilter = THREE.NearestFilter;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map }));
  }
}
