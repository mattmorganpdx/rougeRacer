import { deflateSync } from 'node:zlib';
import type { Plugin } from 'vite';

const NAME = 'Rouge Racer';
const INK = '#12061f';

/** Pixels to a side that the icon is drawn on. Everything larger is the same squares, bigger. */
const GRID = 32;
const SKY = ['#2a0f6e', '#3f1583', '#5a1fb0', '#8a1f9e', '#b8259a', '#e0218a', '#ff3f7f', '#ff7a59'];
const SUN = ['#fff2a8', '#ffe14d', '#ffc23c', '#ff9a3c', '#ff6a5c'];
/** From behind, a square to a letter: body, wing, window, lamp, shadow and tyre, and the star. */
const CAR = [
  '...wwwwwwwwwwwwww...',
  '...w............w...',
  '....bbbbbbbbbbbb....',
  '...bggggggggggggb...',
  '..bbggggggggggggbb..',
  '.bbbbbbbbbbbbbbbbbb.',
  '.blllbbbbssbbbblllb.',
  '.blllbbbssssbbblllb.',
  '.bbbbbbbbssbbbbbbbb.',
  '.tttttttttttttttttt.',
  '.ttt............ttt.',
];
const PAINT: Readonly<Record<string, string>> = { b: '#ff2e93', w: '#35e6ff', g: '#1a0833', l: '#e3122f', t: '#12061f', s: '#ffe14d' };

/** The colour of a square: a striped sun going down behind a road, and a car on its way to it. */
function squareAt(x: number, y: number): string {
  const car = CAR[y - 17]?.[x - 6];
  if (car && car !== '.') return PAINT[car];
  const horizon = 19;
  if (y >= horizon) {
    const half = 2.5 + (y - horizon) * 1.35;
    const off = Math.abs(x + 0.5 - GRID / 2);
    if (off < half) return Math.abs(off - half) < 1 ? '#ffffff' : '#3a2b52';
    return (y - horizon) % 4 < 2 ? '#5a1fb0' : '#421690';
  }
  const [dx, dy] = [x + 0.5 - GRID / 2, y + 0.5 - 13];
  const stripe = y > 12 && y % 3 === 0;
  if (Math.hypot(dx, dy) < 9.5 && !stripe) return SUN[Math.min(SUN.length - 1, Math.floor((y - 4) / 3))];
  return SKY[Math.min(SKY.length - 1, Math.floor(y / 2.4))];
}

const CRC = Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});

function chunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const [size, sum] = [Buffer.alloc(4), Buffer.alloc(4)];
  size.writeUInt32BE(data.length);
  sum.writeUInt32BE((body.reduce((crc, byte) => CRC[(crc ^ byte) & 255] ^ (crc >>> 8), 0xffffffff) ^ 0xffffffff) >>> 0);
  return Buffer.concat([size, body, sum]);
}

/** A PNG of the icon, `size` pixels to a side. The picture takes up `share` of it, for systems that cut icons to a shape of their own. */
export function icon(size: number, share = 1): Buffer {
  const rows = Buffer.alloc(size * (size * 3 + 1));
  const at = (v: number) => Math.min(GRID - 1, Math.max(0, Math.floor(((v + 0.5) / size - (1 - share) / 2) * (GRID / share))));
  const colours = new Map<string, Buffer>();
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const hex = squareAt(at(x), at(y));
      const rgb = colours.get(hex) ?? Buffer.from(hex.slice(1), 'hex');
      colours.set(hex, rgb);
      rgb.copy(rows, y * (size * 3 + 1) + 1 + x * 3);
    }
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0);
  head.writeUInt32BE(size, 4);
  head.set([8, 2], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

const FILES: Readonly<Record<string, () => Buffer | string>> = {
  'icon-192.png': () => icon(192),
  'icon-512.png': () => icon(512),
  'icon-maskable.png': () => icon(512, 0.8),
  'icon-touch.png': () => icon(180),
  'manifest.webmanifest': () =>
    JSON.stringify({
      name: NAME,
      short_name: NAME,
      description: 'Big hair. Bigger slides. An arcade drift racer.',
      start_url: './',
      scope: './',
      display: 'fullscreen',
      display_override: ['fullscreen', 'standalone'],
      orientation: 'landscape',
      background_color: INK,
      theme_color: INK,
      categories: ['games'],
      icons: [
        { src: './icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: './icon-512.png', sizes: '512x512', type: 'image/png' },
        { src: './icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    }),
};

/** What it takes to be put on a home screen. The icon is drawn at build time: there is no picture of it anywhere. */
export const webApp: Plugin = {
  name: 'web-app',
  generateBundle() {
    for (const [fileName, make] of Object.entries(FILES)) this.emitFile({ type: 'asset', fileName, source: make() });
  },
  configureServer(server) {
    server.middlewares.use((request, response, next) => {
      const name = request.url?.slice(1).split('?')[0] ?? '';
      if (!(name in FILES)) return next();
      response.setHeader('Content-Type', name.endsWith('.png') ? 'image/png' : 'application/manifest+json');
      response.end(FILES[name]());
    });
  },
  transformIndexHtml: () => [
    { tag: 'link', attrs: { rel: 'manifest', href: './manifest.webmanifest' }, injectTo: 'head' },
    { tag: 'link', attrs: { rel: 'icon', type: 'image/png', href: './icon-192.png' }, injectTo: 'head' },
    { tag: 'link', attrs: { rel: 'apple-touch-icon', href: './icon-touch.png' }, injectTo: 'head' },
    { tag: 'meta', attrs: { name: 'theme-color', content: INK }, injectTo: 'head' },
  ],
};
