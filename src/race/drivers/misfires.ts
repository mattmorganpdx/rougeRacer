import { drizzle, duchess, knuckle, tantrum } from '../../car/specs';
import { type DriverDef, driver, GOLD, VINYL } from './define';

export const MISFIRES: readonly DriverDef[] = [
  driver({
    id: 'razz',
    name: 'Razz',
    band: 'misfires',
    outfits: {
      house: ['Front Row', 0xe8203a, 0xffd23c],
      tour: ['Old Money', 0x0f6a44, 0xe8c25a, 0x6a1230],
      encore: ['New Money', 0x150c22, 0xffc21c, 0xff2fa0],
      gold: ['Gilt Trip', GOLD, 0xe8203a, VINYL],
    },
    body: 'supercar',
    spec: tantrum,
    ai: { pace: 0.89, aggression: 1, drift: 0.6, line: 0.85, erratic: 0.7, defend: 0.3, station: 112, seed: 2 },
    grid: 1,
  }),
  driver({
    id: 'moxie',
    name: 'Moxie',
    band: 'misfires',
    outfits: {
      house: ['Blackout', 0x3a3352, 0xb6ff3c],
      tour: ['Unmarked', 0x1b6a8c, 0xfff4ff, 0xe3122f],
      encore: ['Loophole', 0x90ea10, 0x1a1030, 0xff3fa4],
      gold: ["Fool's Gold", GOLD, 0xb6ff3c, VINYL],
    },
    body: 'bruiser',
    spec: knuckle,
    ai: { pace: 0.86, aggression: 0.9, drift: 0.6, line: 0.8, erratic: 0.2, defend: 1, station: 60, seed: 4 },
    grid: 4,
  }),
  driver({
    id: 'squall',
    name: 'Squall',
    band: 'misfires',
    outfits: {
      house: ['Light Drizzle', 0x3fd9b0, 0x7a2cd6],
      tour: ['Silver Lining', 0x7a86a8, 0xf4f6ff, 0x3fd9b0],
      encore: ['Sunny Spell', 0x74c4ff, 0xffe14d, 0xff8a3c],
      gold: ['Pot of Gold', GOLD, 0x3fd9b0, VINYL],
    },
    body: 'saloon',
    spec: drizzle,
    ai: { pace: 0.56, aggression: 0.1, drift: 0.6, line: 0.9, erratic: 0.1, defend: 0, station: -65, seed: 8 },
    grid: 8,
  }),
  driver({
    id: 'cortina',
    name: 'Cortina',
    band: 'misfires',
    outfits: {
      house: ['Faded Ermine', 0xf0e6ff, 0xb0308c],
      tour: ['High Tea', 0xffa8c4, 0x1f9e8c, 0xfff4e0],
      encore: ['Crown Jewels', 0x6a1f9a, 0xffd23c, 0x1fb07a],
      gold: ['Family Silver', GOLD, 0xf0e6ff, VINYL],
    },
    body: 'finned',
    spec: duchess,
    ai: { pace: 0.28, aggression: 0.7, drift: 1, line: 0.9, erratic: 1, defend: 0.2, station: 58, seed: 6 },
    grid: 6,
  }),
];
