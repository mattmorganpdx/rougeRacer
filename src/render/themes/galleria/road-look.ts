import type { ZoneKind } from '../../../track/types';
import { scaleHex } from '../../geometry';
import { PAL } from '../../palette';
import type { Interior, RoadLook } from '../../road';
import { ramp } from './garage';
import { concourse, hall } from './mall';
import { type Hour, MALL } from './palette';

function wall(zone: ZoneKind | null, panel: number, side: 1 | -1): [body: number, trim: number] {
  switch (zone) {
    case 'marquee':
      return [panel ? MALL.cream : MALL.rose, PAL.yellow];
    case 'carpark':
      return [panel ? MALL.cream : MALL.peach, side > 0 ? PAL.hotPink : MALL.teal];
    case 'concourse':
    case 'atrium':
      return [panel ? MALL.cream : MALL.mint, MALL.teal];
    case 'ramp':
    case 'roof':
      return [panel ? MALL.concrete : MALL.concreteDark, panel ? PAL.yellow : MALL.ink];
    case 'boulevard':
      return [panel ? PAL.white : MALL.pink, PAL.hotPink];
    default:
      return [panel ? MALL.concrete : MALL.lemon, PAL.orange];
  }
}

function ground(zone: ZoneKind | null, band: number): [top: number, bank: number] {
  switch (zone) {
    case 'marquee':
      return [band ? MALL.paving : MALL.pavingAlt, MALL.pavingAlt];
    case 'carpark':
      return [band ? MALL.tarmac : MALL.tarmacAlt, MALL.tarmac];
    case 'boulevard':
      return [band ? MALL.lawn : MALL.lawnAlt, MALL.lawn];
    default:
      return [band ? MALL.concrete : scaleHex(MALL.concrete, 0.95), MALL.concreteDark];
  }
}

export function roadLook(hour: Hour, street: number): RoadLook {
  const interiors: Record<string, Interior> = { concourse: concourse(hour), atrium: hall(hour), ramp: ramp(hour, street) };
  return {
    ...hour.road,
    gate: PAL.cyan,
    chevron: { board: PAL.hotPink, arrow: PAL.white, post: MALL.ink },
    barrier: (zone, panel, side) => {
      const [body, trim] = wall(zone, panel, side);
      return [hour.shade(body), trim];
    },
    verge: ground,
    interior: (zone) => interiors[zone ?? ''],
  };
}
