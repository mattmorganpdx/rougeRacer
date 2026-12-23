import type { ZoneKind } from '../../../track/types';
import { scaleHex } from '../../geometry';
import { PAL } from '../../palette';
import type { RoadLook } from '../../road';
import { ALPINE, type Hour } from './palette';
import { iceTunnel } from './tunnel';

function wall(zone: ZoneKind | null, panel: number, side: 1 | -1): [body: number, trim: number] {
  switch (zone) {
    case 'stage':
      return [panel ? PAL.indigo : scaleHex(PAL.violet, 0.7), PAL.yellow];
    case 'village':
      return [panel ? ALPINE.timber : ALPINE.timberDark, ALPINE.gold];
    // Piste netting, so that every hairpin is drawn in orange against the snow.
    case 'pines':
      return [panel ? 0xff7a3c : 0xe0562e, PAL.yellow];
    case 'ridge':
      return [panel ? PAL.indigo : scaleHex(PAL.indigo, 1.5), side > 0 ? PAL.hotPink : PAL.cyan];
    case 'descent':
    case 'bowl':
      return [panel ? 0xff3556 : PAL.white, panel ? PAL.white : 0xff3556];
    case 'lake':
      return [panel ? 0x5fc8f0 : 0x46a6dc, PAL.white];
    default:
      return [panel ? 0x2a3a88 : 0x22307a, PAL.mint];
  }
}

export const roadLook = ({ road, walls }: Hour): RoadLook => ({
  ...road,
  gate: PAL.mint,
  chevron: { board: PAL.ink, arrow: PAL.mint, post: PAL.steel },
  barrier: (zone, panel, side) => {
    const [body, trim] = wall(zone, panel, side);
    return [scaleHex(body, walls), trim];
  },
  verge: (_, band) => [band ? ALPINE.snow : ALPINE.snowAlt, ALPINE.drift],
  interior: () => iceTunnel,
});
