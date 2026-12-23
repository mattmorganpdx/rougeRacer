import type { ZoneKind } from '../../../track/types';
import { scaleHex } from '../../geometry';
import { PAL } from '../../palette';
import type { RoadLook } from '../../road';
import { type Hour, SEASIDE } from './palette';
import { arcade } from './tunnel';

function wall(zone: ZoneKind | null, panel: number, side: 1 | -1): [body: number, trim: number] {
  switch (zone) {
    case 'beach':
      return [panel ? PAL.white : scaleHex(PAL.pink, 0.95), PAL.white];
    case 'hill':
      return [panel ? PAL.steel : scaleHex(PAL.steel, 0.85), panel ? PAL.yellow : PAL.ink];
    case 'relay':
      return [panel ? PAL.steel : scaleHex(PAL.steel, 0.85), panel ? PAL.cyan : PAL.ink];
    case 'stage':
      return [panel ? PAL.indigo : scaleHex(PAL.violet, 0.7), PAL.yellow];
    default:
      return [panel ? PAL.indigo : scaleHex(PAL.indigo, 1.35), side > 0 ? PAL.hotPink : PAL.cyan];
  }
}

function ground(zone: ZoneKind | null, band: number): [top: number, bank: number] {
  switch (zone) {
    case 'beach':
      return [band ? SEASIDE.boards : SEASIDE.boardsAlt, SEASIDE.sand];
    case 'hill':
    case 'relay':
      return [band ? SEASIDE.grass : scaleHex(SEASIDE.grass, 0.94), SEASIDE.rock];
    default:
      return [band ? PAL.plaza : scaleHex(PAL.plaza, 1.12), PAL.indigo];
  }
}

export const roadLook = ({ road, walls }: Hour): RoadLook => ({
  ...road,
  gate: PAL.cyan,
  chevron: { board: PAL.ink, arrow: PAL.yellow, post: PAL.steel },
  barrier: (zone, panel, side) => {
    const [body, trim] = wall(zone, panel, side);
    return [scaleHex(body, walls), trim];
  },
  verge: ground,
  interior: () => arcade,
});
