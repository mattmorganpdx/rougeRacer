import { scaleHex } from './geometry';
import { PAL } from './palette';

/** Size of the picture a tag is painted in, pixels. One picture pixel is one game pixel. */
export const TAG_WIDTH = 72;
export const TAG_HEIGHT = 16;

const GLYPH_HEIGHT = 7;
/** Two more than the glyphs above and below, border included. */
const PLATE_HEIGHT = GLYPH_HEIGHT + 4;
/** The plate leans one pixel for every this many rows, like the plates of the HUD. */
const LEAN = 4;
const MAX_LEAN = Math.floor((PLATE_HEIGHT - 1) / LEAN);

/** Rows from the top, `#` for ink. */
const GLYPHS: Record<string, string> = {
  A: '.###. ##.## ##.## ##### ##.## ##.## ##.##',
  B: '####. ##.## ##.## ####. ##.## ##.## ####.',
  C: '.#### ##... ##... ##... ##... ##... .####',
  D: '####. ##.## ##.## ##.## ##.## ##.## ####.',
  E: '##### ##... ##... ####. ##... ##... #####',
  F: '##### ##... ##... ####. ##... ##... ##...',
  G: '.#### ##... ##... ##.## ##.## ##.## .####',
  H: '##.## ##.## ##.## ##### ##.## ##.## ##.##',
  I: '## ## ## ## ## ## ##',
  J: '...## ...## ...## ...## ##.## ##.## .###.',
  K: '##.## ##.## ####. ###.. ####. ##.## ##.##',
  L: '##... ##... ##... ##... ##... ##... #####',
  M: '##...## ###.### ####### ##.#.## ##...## ##...## ##...##',
  N: '##..## ###.## ###### ##.### ##..## ##..## ##..##',
  O: '.###. ##.## ##.## ##.## ##.## ##.## .###.',
  P: '####. ##.## ##.## ####. ##... ##... ##...',
  Q: '.###.. ##.##. ##.##. ##.##. ##.##. ##.##. .#####',
  R: '####. ##.## ##.## ####. ##.## ##.## ##.##',
  S: '.#### ##... ##... .###. ...## ...## ####.',
  T: '###### ..##.. ..##.. ..##.. ..##.. ..##.. ..##..',
  U: '##.## ##.## ##.## ##.## ##.## ##.## .###.',
  V: '##.## ##.## ##.## ##.## ##.## .###. ..#..',
  W: '##...## ##...## ##...## ##.#.## ####### ###.### ##...##',
  X: '##.## ##.## .###. ..#.. .###. ##.## ##.##',
  Y: '##..## ##..## .####. ..##.. ..##.. ..##.. ..##..',
  Z: '##### ...## ..##. .##.. ##... ##... #####',
  '0': '.###. ##.## ##.## ##.## ##.## ##.## .###.',
  '1': '.## ### .## .## .## .## .##',
  '2': '####. ...## ...## .###. ##... ##... #####',
  '3': '####. ...## ...## .###. ...## ...## ####.',
  '4': '##.## ##.## ##.## ##### ...## ...## ...##',
  '5': '##### ##... ##... ####. ...## ...## ####.',
  '6': '.###. ##... ##... ####. ##.## ##.## .###.',
  '7': '##### ...## ...## ..##. ..##. .##.. .##..',
  '8': '.###. ##.## ##.## .###. ##.## ##.## .###.',
  '9': '.###. ##.## ##.## .#### ...## ...## .###.',
  ' ': '.. .. .. .. .. .. ..',
};

const glyphsOf = (text: string) => [...text.toUpperCase()].map((ch) => (GLYPHS[ch] ?? GLYPHS[' ']).split(' '));

function textWidth(text: string): number {
  return glyphsOf(text).reduce((w, rows) => w + rows[0].length + 1, -1);
}

const placeWidth = (place: string) => textWidth(place) + 4;

/** Pixels across the drawn part of a tag, lean and shadow included. */
export function tagWidth(place: string, name: string): number {
  return 1 + placeWidth(place) + 2 + textWidth(name) + 2 + 1 + MAX_LEAN + 1;
}

const isDark = (hex: number) => ((hex >> 16) & 255) * 0.3 + ((hex >> 8) & 255) * 0.59 + (hex & 255) * 0.11 < 110;

export interface TagLook {
  place: string;
  name: string;
  /** Paint of the car it belongs to, behind the place. */
  paint: number;
  /** Border: one colour per band. */
  border: number;
}

/**
 * Paint a tag into the RGBA picture `out`, top row first: a leaning plate with a hard shadow, the place on the car's own
 * colour and the name beside it, and a pointer underneath. Centred on the picture.
 */
export function paintTag(out: Uint8Array, { place, name, paint, border }: TagLook): void {
  out.fill(0);
  const put = (x: number, y: number, hex: number, alpha = 255) => {
    if (x < 0 || x >= TAG_WIDTH || y < 0 || y >= TAG_HEIGHT) return;
    out.set([(hex >> 16) & 255, (hex >> 8) & 255, hex & 255, alpha], (y * TAG_WIDTH + x) * 4);
  };
  const left = Math.floor((TAG_WIDTH - tagWidth(place, name)) / 2);
  const lean = (y: number) => left + Math.floor((PLATE_HEIGHT - 1 - y) / LEAN);
  const block = placeWidth(place);
  const plate = 1 + block + 2 + textWidth(name) + 2 + 1;

  for (let y = 0; y < PLATE_HEIGHT; y++) for (let x = 0; x < plate; x++) put(lean(y) + x + 1, y + 1, PAL.ink);
  for (let y = 0; y < PLATE_HEIGHT; y++) {
    for (let x = 0; x < plate; x++) {
      const edge = y === 0 || y === PLATE_HEIGHT - 1 || x === 0 || x === plate - 1;
      if (edge) put(lean(y) + x, y, border);
      else if (x <= block) put(lean(y) + x, y, y % 2 ? paint : scaleHex(paint, 0.9));
      else put(lean(y) + x, y, y % 2 ? 0x2a0f6e : 0x1b0a48, 225);
    }
  }
  // Upright: at this size leaning letters fall apart.
  const textLeft = lean(Math.floor(PLATE_HEIGHT / 2));
  const write = (text: string, from: number, hex: number) => {
    let x = from;
    for (const rows of glyphsOf(text)) {
      rows.forEach((row, dy) => [...row].forEach((c, dx) => c === '#' && put(textLeft + x + dx, dy + 2, hex)));
      x += rows[0].length + 1;
    }
  };
  write(place, 3, isDark(paint) ? PAL.white : PAL.ink);
  write(name, 1 + block + 2, PAL.white);

  const middle = Math.floor(TAG_WIDTH / 2);
  for (let i = 0; i < 3; i++) for (let x = -2 + i; x <= 2 - i; x++) put(middle + x, PLATE_HEIGHT + i, border);
}
