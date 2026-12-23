import { PAL } from '../../palette';
import { cssHex, type SignAtlas } from '../../signs';

/** What the signs say: text, colour of the frame, colour of the lettering. */
const SIGNS = [
  ['GLAMOUR PRIX', PAL.cyan, PAL.yellow],
  ['LASER PEAK', PAL.hotPink, PAL.mint],
  ['OBSERVATORY', PAL.violet, PAL.cyan],
  ['ICE TUNNEL', PAL.cyan, PAL.white],
  ['SKY LIFT', PAL.yellow, PAL.white],
  ['COCOA BAR', PAL.orange, PAL.yellow],
  ['FROST BITES', PAL.cyan, PAL.pink],
  ['SNOW DISCO', PAL.hotPink, PAL.cyan],
  ['SKI HIRE', PAL.mint, PAL.white],
  ['FONDUE A GOGO', PAL.yellow, PAL.orange],
] as const;

/** Signs that suit the front of a chalet; the others belong to a landmark. */
export const CHALET_SIGNS: string[] = ['COCOA BAR', 'FROST BITES', 'SNOW DISCO', 'SKI HIRE', 'FONDUE A GOGO'];

/** Tonight's show: the mountain, its lasers and the hour. */
function drawPoster(g: CanvasRenderingContext2D, width: number, height: number): void {
  const sky = g.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#0a0f52');
  sky.addColorStop(0.7, '#1f86d0');
  sky.addColorStop(1, '#7df2e6');
  g.fillStyle = sky;
  g.fillRect(0, 0, width, height);

  const [px, py] = [250, 118];
  [PAL.hotPink, PAL.mint, PAL.yellow, PAL.cyan, PAL.hotPink, PAL.mint, PAL.yellow].forEach((tone, i) => {
    const a = -Math.PI / 2 + (i - 3) * 0.36;
    g.fillStyle = cssHex(tone);
    g.beginPath();
    g.moveTo(px, py);
    g.lineTo(px + Math.cos(a - 0.05) * 420, py + Math.sin(a - 0.05) * 420);
    g.lineTo(px + Math.cos(a + 0.05) * 420, py + Math.sin(a + 0.05) * 420);
    g.fill();
  });
  const shape = (fill: string, points: [number, number][]) => {
    g.fillStyle = fill;
    g.beginPath();
    for (const [x, y] of points) g.lineTo(x, y);
    g.fill();
  };
  shape('#2a3f9c', [[0, height], [px, py - 14], [510, height]]);
  shape('#18246e', [[px, py - 14], [510, height], [300, height], [270, 250]]);
  shape('#f2f6ff', [[px, py - 14], [330, 212], [288, 196], [262, 236], [226, 200], [172, 224]]);

  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const [text, y, size, ink] of [['LIVE FROM', 92, 84, PAL.yellow], ['THE SUMMIT', 194, 112, PAL.white], ['ALL NIGHT', 304, 84, PAL.mint]] as const) {
    g.font = `italic 900 ${size}px "Arial Black", Impact, sans-serif`;
    g.fillStyle = cssHex(PAL.ink);
    g.fillText(text, 738, y + 8, 530);
    g.fillStyle = cssHex(ink);
    g.fillText(text, 730, y, 530);
  }
}

export const SIGN_ATLAS: SignAtlas = { signs: SIGNS, billboard: drawPoster };
