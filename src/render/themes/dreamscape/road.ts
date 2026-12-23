import type { Ribbon } from '../../../bonus/types';
import { add, type GeoBuilder, mul, type SectorBuilder, UP } from '../../geometry';
import { onRoad, rightOf } from '../../road';
import type { Look } from './looks';

const EDGE = 0.55;
const THICKNESS = 0.9;

/** The deck, in the air with nothing under it, one shade for every other lane. The edges go into `lit`. */
export function buildDeck(ribbon: Ribbon, sectors: SectorBuilder, lit: GeoBuilder, { road }: Look): void {
  const { samples, laneWidth, chart } = ribbon;
  const seam = (k: number) => (k - chart.lanes / 2) * laneWidth;
  // The two ends are where a lap would join up.
  for (let i = 1; i < samples.length - 2; i++) {
    const [a, b] = [samples[i], samples[i + 1]];
    const g = sectors.at(a.s);
    const half = a.width / 2;
    const strip = (to: GeoBuilder, x0: number, x1: number, tone: number, up = 0) =>
      to.quad(onRoad(a, x0, up), onRoad(a, x1, up), onRoad(b, x1, up), onRoad(b, x0, up), tone, UP, true);
    strip(g, -half, seam(0), road.lanes[1]);
    for (let k = 0; k < chart.lanes; k++) strip(g, seam(k), seam(k + 1), road.lanes[k % 2]);
    strip(g, seam(chart.lanes), half, road.lanes[1]);
    for (let k = 1; k < chart.lanes && i % 5 < 2; k++) strip(g, seam(k) - 0.06, seam(k) + 0.06, 0x8f86c4, 0.02);
    for (const side of [-1, 1]) {
      strip(lit, side * half, side * (half - EDGE), road.edge[Math.floor(i / 5) % 2], 0.03);
      const out = mul(rightOf(a), side);
      const down = (c: typeof a) => add(onRoad(c, side * (half - 0.8)), [0, -THICKNESS, 0]);
      g.quad(onRoad(a, side * half), onRoad(b, side * half), down(b), down(a), road.side, out, true);
    }
  }
}
