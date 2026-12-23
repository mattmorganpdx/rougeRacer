import type { ZoneKind } from '../../../track/types';
import type { TrackField } from '../../field';
import { scaleHex } from '../../geometry';
import { PAL } from '../../palette';
import type { RoadLook } from '../../road';
import { type Hour, LOT } from './palette';
import { interiorOf } from './stages';

function wall(zone: ZoneKind | null, panel: number): [body: number, trim: number] {
  switch (zone) {
    // Black and white, like the sticks of a clapperboard.
    case 'avenue':
      return [panel ? LOT.cream : LOT.ink, LOT.orange];
    case 'western':
      return [panel ? LOT.wood : LOT.woodDark, LOT.gold];
    case 'monster':
      return [panel ? LOT.card : LOT.cardDark, PAL.red];
    case 'gameshow':
      return [panel ? PAL.hotPink : LOT.gold, 0xfffbe0];
    case 'space':
      return [panel ? 0x2c3566 : 0x222a54, PAL.cyan];
    case 'tank':
      return [panel ? LOT.cream : 0x2b7bc4, LOT.coral];
    case 'yard':
      return [panel ? LOT.coral : LOT.cream, LOT.gold];
    case 'trucks':
      return [panel ? LOT.gold : LOT.ink, LOT.cream];
    case 'gate':
      return [panel ? LOT.cream : scaleHex(LOT.cream, 0.88), LOT.coral];
    default:
      return [panel ? LOT.teal : LOT.tealDark, LOT.cream];
  }
}

function ground(zone: ZoneKind | null, band: number): [top: number, bank: number] {
  switch (zone) {
    case 'gate':
      return [band ? LOT.lawn : LOT.lawnDark, LOT.lawnDark];
    case 'yard':
      return [band ? LOT.hills : scaleHex(LOT.hills, 0.95), LOT.hillsHigh];
    default:
      return [band ? LOT.concrete : LOT.concreteDark, LOT.tarmac];
  }
}

export const roadLook = (field: TrackField, { road, walls }: Hour): RoadLook => ({
  ...road,
  gate: PAL.cyan,
  chevron: { board: LOT.ink, arrow: LOT.gold, post: LOT.steel },
  barrier: (zone, panel) => {
    const [body, trim] = wall(zone, panel);
    return [scaleHex(body, walls), trim];
  },
  verge: ground,
  interior: (zone) => interiorOf(field, zone),
});
