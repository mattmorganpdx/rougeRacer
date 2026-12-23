import { manifesto, metronome, seance } from '../../car/specs';
import { type DriverDef, driver, GOLD, VINYL } from './define';

export const ZINGERS: readonly DriverDef[] = [
  driver({
    id: 'ruckus',
    name: 'Ruckus',
    band: 'zingers',
    outfits: {
      house: ['Untitled', 0x000000, 0xff5a1f, 0xf2e6c8],
      tour: ['Untitled No. 2', 0x6a0c02, 0xf2e6c8, 0xff5a1f],
      encore: ['Negative Space', 0x8a8f98, 0x140a2e, 0xff5a1f],
      gold: ['Irony, in Gold', GOLD, 0xff5a1f, VINYL],
    },
    body: 'brake',
    spec: manifesto,
    ai: { pace: 0.72, aggression: 0.3, drift: 0.8, line: 0.85, erratic: 0.3, defend: 0, station: 100, seed: 10, contrary: 1 },
    grid: 1.5,
  }),
  driver({
    id: 'velour',
    name: 'Velour',
    band: 'zingers',
    outfits: {
      house: ['Dry Clean Only', 0x904d00, 0xffe3a8, 0xff5a1f],
      tour: ['Do Not Touch', 0x8fa3bd, 0xffe3a8, 0x904d00],
      encore: ['Crushed', 0x82103c, 0xffb84a, 0xffe3a8],
      gold: ['Solid Gold Loop', GOLD, 0xffe3a8, VINYL],
    },
    body: 'pickup',
    spec: metronome,
    ai: { pace: 0.5, aggression: 0.4, drift: 0.8, line: 0.9, erratic: 0, defend: 0, station: 20, seed: 11 },
    grid: 4.5,
  }),
  driver({
    id: 'fugue',
    name: 'Fugue',
    band: 'zingers',
    outfits: {
      house: ['Pale Interest', 0xaaffc9, 0x6a4fd8, 0x140a2e],
      tour: ['Long Exposure', 0x0c0e86, 0xaaffc9, 0xf2e6c8],
      encore: ['Northern Light', 0x0a8a78, 0xf2e6c8, 0xff5a1f],
      gold: ['Hollow Gold', GOLD, 0xaaffc9, VINYL],
    },
    body: 'teardrop',
    spec: seance,
    ai: { pace: 0.4, aggression: 0, drift: 0.7, line: 1, erratic: 0.1, defend: 0, station: -60, seed: 12 },
    grid: 6.5,
  }),
];
