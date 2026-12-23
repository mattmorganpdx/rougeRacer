import { PAL } from '../../palette';
import { cssHex, type SignAtlas } from '../../signs';
import { MALL } from './palette';

const SIGNS = [
  ['GLAMOUR PRIX', PAL.hotPink, PAL.yellow],
  ['GALLERIA', MALL.teal, PAL.white],
  ['FOOD COURT', PAL.orange, PAL.yellow],
  ['PERM PALACE', PAL.pink, PAL.white],
  ['MEGA SCRUNCH', PAL.violet, PAL.mint],
  ['PRETZEL WHIZ', PAL.yellow, PAL.orange],
  ['VIDEO ORBIT', PAL.cyan, PAL.pink],
  ['LEG WARMERS', PAL.mint, PAL.hotPink],
  ['SODA CLOUD', PAL.cyan, PAL.white],
  ['ROLLER SOCKS', PAL.hotPink, PAL.cyan],
] as const;

export const SHOPS: readonly string[] = ['PERM PALACE', 'MEGA SCRUNCH', 'VIDEO ORBIT', 'LEG WARMERS', 'ROLLER SOCKS'];
export const FOOD: readonly string[] = ['PRETZEL WHIZ', 'SODA CLOUD'];

/** A bulging shopping bag in front of a sunburst, and the only word that matters. */
function drawSale(g: CanvasRenderingContext2D, width: number, height: number): void {
  g.fillStyle = cssHex(MALL.lemon);
  g.fillRect(0, 0, width, height);
  g.fillStyle = cssHex(MALL.peach);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    g.beginPath();
    g.moveTo(230, 210);
    g.lineTo(230 + Math.cos(a) * 1100, 210 + Math.sin(a) * 1100);
    g.lineTo(230 + Math.cos(a + 0.22) * 1100, 210 + Math.sin(a + 0.22) * 1100);
    g.fill();
  }
  g.lineWidth = 16;
  g.strokeStyle = cssHex(MALL.ink);
  g.beginPath();
  g.arc(230, 130, 58, Math.PI, 0);
  g.stroke();
  g.fillStyle = cssHex(PAL.hotPink);
  g.beginPath();
  for (const [x, y] of [[118, 128], [342, 128], [372, 352], [88, 352]]) g.lineTo(x, y);
  g.closePath();
  g.fill();
  g.stroke();
  g.fillStyle = cssHex(PAL.white);
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const [a, r] = [(i / 10) * Math.PI * 2, i % 2 ? 34 : 78];
    g.lineTo(230 + Math.sin(a) * r, 246 - Math.cos(a) * r);
  }
  g.fill();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const [text, y, size] of [['MEGA', 118, 170], ['SALE!', 274, 190]] as const) {
    g.font = `italic 900 ${size}px "Arial Black", Impact, sans-serif`;
    g.fillStyle = cssHex(MALL.ink);
    g.fillText(text, 710, y + 10, 570);
    g.fillStyle = cssHex(PAL.hotPink);
    g.fillText(text, 700, y, 570);
  }
}

export const SIGN_ATLAS: SignAtlas = { signs: SIGNS, billboard: drawSale };
