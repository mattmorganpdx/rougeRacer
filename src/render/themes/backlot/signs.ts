import { PAL } from '../../palette';
import { cssHex, type SignAtlas } from '../../signs';
import { LOT } from './palette';

/** What the signs say: text, colour of the frame, colour of the lettering. */
const SIGNS = [
  ['GLAMOUR PRIX', LOT.orange, LOT.gold],
  ['STUDIO 8X', LOT.teal, LOT.cream],
  ['ON AIR', PAL.red, 0xff8a8a],
  ['APPLAUSE', LOT.gold, PAL.pink],
  ['QUIET PLEASE', PAL.red, LOT.cream],
  ['WIN BIG', PAL.cyan, LOT.gold],
  ['CATERING', LOT.coral, LOT.cream],
  ['COSTUMES', PAL.pink, PAL.mint],
  ['SALOON', LOT.woodDark, LOT.gold],
  ['HATS & HAY', LOT.woodDark, LOT.cream],
] as const;

/** A coming attraction: a tin robot, a rose and a big moon. */
function drawPoster(g: CanvasRenderingContext2D, width: number, height: number): void {
  const sky = g.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, '#0d3b66');
  sky.addColorStop(0.6, '#1f9a9a');
  sky.addColorStop(1, '#ff9a3c');
  g.fillStyle = sky;
  g.fillRect(0, 0, width, height);
  const box = (color: number | string, x: number, y: number, w: number, h: number) => {
    g.fillStyle = typeof color === 'string' ? color : cssHex(color);
    g.fillRect(x, y, w, h);
  };
  const disc = (color: number | string, x: number, y: number, r: number) => {
    g.fillStyle = typeof color === 'string' ? color : cssHex(color);
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  };
  disc('#fff2c0', 210, 175, 160);

  // The leading man.
  box('#5f7888', 90, 300, 240, 90);
  box('#9fb8c4', 120, 90, 180, 170);
  box('#5f7888', 175, 258, 70, 46);
  box('#5f7888', 200, 48, 20, 44);
  disc(PAL.red, 210, 44, 18);
  for (const x of [165, 255]) {
    disc(LOT.ink, x, 150, 32);
    disc(LOT.gold, x, 150, 20);
  }
  box(LOT.ink, 155, 208, 110, 26);
  for (let i = 0; i < 5; i++) box(LOT.cream, 160 + i * 21, 212, 15, 18);
  // The rose between his teeth.
  g.save();
  g.translate(300, 222);
  g.rotate(-0.25);
  box(0x2fae62, -110, -5, 130, 10);
  disc(PAL.red, 34, 0, 30);
  disc('#b0122e', 38, 2, 15);
  g.restore();

  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const [text, y, size, ink] of [['TIN CAN', 105, 130, LOT.gold], ['ROMEO', 225, 130, LOT.cream], ['TONIGHT, WITH FEELING', 335, 48, LOT.ink]] as const) {
    g.font = `italic 900 ${size}px "Arial Black", Impact, sans-serif`;
    if (ink !== LOT.ink) {
      g.fillStyle = cssHex(LOT.ink);
      g.fillText(text, 706, y + 9, 580);
    }
    g.fillStyle = cssHex(ink);
    g.fillText(text, 698, y, 580);
  }
}

export const SIGN_ATLAS: SignAtlas = { signs: SIGNS, billboard: drawPoster };
