import { songFor } from '../audio/songs';
import { STAGES } from '../bonus';
import type { DriverDef } from '../race/roster';
import type { VenueDef } from '../track/types';
import { CAST } from './cast';
import { el } from './dom';
import { BANDS } from './field';

export interface CreditBlock {
  title: string;
  /** A name, or a part and who played it. */
  lines: (string | [part: string, name: string])[];
}

function partOf({ id, name, car }: DriverDef): [string, string] {
  const at = car.name.replace(/^The /, 'the ');
  return [name, CAST[id] ? `${CAST[id].instrument.toLowerCase()} and ${at}` : at];
}

/** Everybody who was there, whoever they are by now, and some who should not have been. */
export function creditsFor(player: Pick<DriverDef, 'name'>, roster: readonly DriverDef[], venues: readonly VenueDef[]): CreditBlock[] {
  const bands = [...new Set(roster.map((d) => d.band))];
  return [
    { title: 'STARRING', lines: [player.name] },
    ...bands.map((band): CreditBlock => ({ title: BANDS[band], lines: roster.filter((d) => d.band === band).map(partOf) })),
    { title: 'YOUR HOSTS', lines: [['Hype, hair and snacks', 'Rex Rialto'], ['Everything else', 'SYNTHIA']] },
    { title: 'SONGS', lines: venues.map((v): [string, string] => [songFor(v.standard).title, v.name]).concat(Object.values(STAGES).map(({ title }) => [title, 'Music Video'])) },
    { title: 'DIRTY TRICKS', lines: [['Gadgets', 'Gearweasel'], ['Expenses', 'Derek Payola'], ['Saw nothing', 'The Stewards'], ['Cones', 'As themselves']] },
    { title: 'MADE OF', lines: [['Every triangle', 'Three.js'], ['Every note', 'Arithmetic'], ['No recordings, no pictures', 'Honestly']] },
    { title: 'SORRY TO HAVE MISSED IT', lines: ['Jess Bright'] },
    { title: 'SPECIAL THANKS', lines: ['The van', 'The other van', 'Whoever fed the stewards', "Rex's mother, on line two"] },
    { title: 'NO CONES WERE HARMED', lines: ['Several were inconvenienced'] },
    { title: 'SEE YOU ON THE NEXT TOUR', lines: [] },
  ];
}

/** Rolls up behind a window. Without motion it stands still, and can be scrolled. */
export class CreditsRoll {
  readonly root: HTMLElement;

  constructor(parent: HTMLElement) {
    this.root = el('rr-credits', parent);
  }

  start(blocks: readonly CreditBlock[]): void {
    this.root.replaceChildren();
    const roll = el('rr-credits-roll', this.root);
    for (const { title, lines } of blocks) {
      const block = el('rr-credit', roll);
      el('rr-credit-title', block, title);
      for (const line of lines) {
        if (typeof line === 'string') el('rr-credit-name', block, line);
        else {
          const row = el('rr-credit-part', block);
          el('', row, line[0]);
          el('', row, line[1]);
        }
      }
    }
    this.root.scrollTop = 0;
  }

  scroll(step: number): void {
    this.root.scrollBy({ top: step * this.root.clientHeight * 0.5 });
  }
}
