import type { GameView } from '../core/game';
import type { VariantId, VenueDef } from '../track/types';
import { variantsOf } from '../track/variants';
import { button, CAPS, el, keyCaps, prompt, Readout } from './dom';
import { holder } from './field';
import { formatTime } from './format';
import { MiniMap } from './minimap';

export interface VenueActions {
  select(id: string, variant: VariantId): void;
  race(): void;
  back(): void;
}

const around = <T>(list: readonly T[], at: number, step: number): T => list[(at + step + list.length) % list.length];

/** The venue `step` stops along the tour, wrapping round, in the same variant if it has it. */
export function nextVenue(venues: readonly VenueDef[], { venue, variant }: Pick<GameView, 'venue' | 'variant'>, step: number): [id: string, variant: VariantId] {
  const to = around(venues, venues.indexOf(venue), step);
  return [to.id, variantsOf(to).includes(variant) ? variant : 'standard'];
}

/** The variant `step` places down the list, wrapping round. */
export function nextVariant(venue: VenueDef, variant: VariantId, step: number): VariantId {
  const variants = variantsOf(venue);
  return around(variants, variants.indexOf(variant), step);
}

/** Where to race: the stops of the tour along the top, and below them a map, the variants and the records of the one picked. */
export class VenueScreen {
  private stops = new Map<string, HTMLElement>();
  private name: Readout;
  private blurb: Readout;
  private facts: Readout;
  private map: MiniMap;
  private variants: HTMLElement;
  private bestLap: { time: Readout; driver: Readout };
  private bestTotal: { time: Readout; driver: Readout };
  /** What was last filled in. */
  private shown: GameView['track'] | null = null;

  constructor(root: HTMLElement, { venues, track }: GameView, private actions: VenueActions) {
    const screen = el('rr-screen rr-venues', root);
    el('rr-headline', screen, 'NEXT STOP');

    const tour = el('rr-stops', screen);
    keyCaps(el('rr-venue-keys', tour), CAPS.steer);
    venues.forEach(({ id, name }, i) => {
      const stop = button('rr-stop', tour, () => actions.select(id, 'standard'));
      el('rr-stop-number', stop, String(i + 1));
      el('rr-stop-name', stop, name.toUpperCase());
      this.stops.set(id, stop);
    });

    const plate = el('rr-plate rr-venue-plate', screen);
    this.map = new MiniMap(plate, track);
    const words = el('rr-venue-words', plate);
    this.name = new Readout('rr-venue-name', words);
    this.blurb = new Readout('rr-venue-blurb', words);
    this.facts = new Readout('rr-label', words);
    const record = (label: string) => {
      const row = el('rr-row', words);
      el('rr-label', row, label);
      return { driver: new Readout('rr-label rr-record-driver', row), time: new Readout('rr-time', row) };
    };
    this.bestLap = record('BEST LAP');
    this.bestTotal = record('BEST RACE');
    const list = el('rr-variants', plate);
    keyCaps(el('rr-venue-keys', list), CAPS.livery);
    this.variants = el('rr-variant-list', list);

    const foot = el('rr-select-foot', screen);
    prompt(el('rr-prompt-main', foot), CAPS.confirm, 'RACE!', actions.race);
    prompt(el('rr-prompts', foot), CAPS.back, 'DRIVERS', actions.back);
  }

  update({ venue, variant, track, records, roster }: GameView): void {
    this.bestLap.time.set(formatTime(records.bestLap));
    this.bestLap.driver.set(holder(roster, records.bestLapDriver, records.bestLapManual));
    this.bestTotal.time.set(formatTime(records.bestTotal));
    this.bestTotal.driver.set(holder(roster, records.bestTotalDriver, records.bestTotalManual));
    if (track === this.shown) return;
    this.shown = track;
    for (const [id, stop] of this.stops) stop.classList.toggle('rr-picked', id === venue.id);
    this.name.set(venue.name.toUpperCase());
    this.blurb.set(venue.blurb);
    this.facts.set(`${(track.length / 1000).toFixed(1)} KM · ${track.def.laps} LAPS`);
    this.map.setTrack(track);
    this.variants.replaceChildren();
    for (const v of variantsOf(venue)) {
      button(v === variant ? 'rr-variant rr-picked' : 'rr-variant', this.variants, () => this.actions.select(venue.id, v)).append(v.toUpperCase());
    }
  }
}
