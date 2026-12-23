import { PAL } from '../../palette';
import { cssHex, type SignAtlas } from '../../signs';

/** What the signs say: text, colour of the frame, colour of the lettering. */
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

/** Signs that suit a city wall; the others belong to a landmark. */
export const CITY_SIGNS: string[] = ['HOT WAX', 'ROLLERAMA', 'STAR DINER', 'SYNTH CITY', 'LIP GLOSS', 'HOTEL NOVA', 'LUMIGRAMS'];

function starPath(g: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const k = i % 2 ? r * 0.45 : r;
    g.lineTo(x + Math.sin(a) * k, y - Math.cos(a) * k);
  }
  g.closePath();
}

function drawBillboard(g: CanvasRenderingContext2D, width: number, height: number): void {
  const sky = g.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, cssHex(PAL.violet));
  sky.addColorStop(0.55, cssHex(PAL.hotPink));
  sky.addColorStop(1, cssHex(PAL.yellow));
  g.fillStyle = sky;
  g.fillRect(0, 0, width, height);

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
  g.fillStyle = cssHex(PAL.pink);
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
  g.fillStyle = cssHex(PAL.ink);
  g.fillRect(146, 178, 64, 38);
  g.fillRect(222, 178, 64, 38);
  g.fillRect(200, 184, 30, 10);
  g.fillStyle = cssHex(PAL.cyan);
  g.fillRect(154, 184, 24, 10);
  g.fillRect(230, 184, 24, 10);
  g.fillStyle = cssHex(PAL.hotPink);
  g.fillRect(190, 254, 50, 14);
  g.fillStyle = cssHex(PAL.yellow);
  starPath(g, 300, 105, 44);
  g.fill();

  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const [text, y, size] of [['STARBRIGHT', 140, 108], ['RECORDS', 262, 108]] as const) {
    g.font = `italic 900 ${size}px "Arial Black", Impact, sans-serif`;
    g.fillStyle = cssHex(PAL.ink);
    g.fillText(text, 712, y + 8, 580);
    g.fillStyle = cssHex(PAL.white);
    g.fillText(text, 704, y, 580);
  }
}

export const SIGN_ATLAS: SignAtlas = { signs: SIGNS, billboard: drawBillboard };
