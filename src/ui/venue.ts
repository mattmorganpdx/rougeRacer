import type { GameView } from '../core/game';
import { nextVenue } from '../race/venue-pick';
import type { VariantId, VenueDef } from '../track/types';
import { variantsOf } from '../track/variants';
import { button, CAPS, el, keyCaps, mark, prompt, Readout, replay } from './dom';
import { holder } from './field';
import { formatTime } from './format';
import { KIND_NAMES } from './ghost-text';
import { TrackMap } from './minimap';
import { portrait } from './portraits';
import { type Mark, posterSize, ticketsFor } from './venue-marks';

export interface VenueActions {
  select(id: string, variant: VariantId): void;
  race(): void;
  back(): void;
  /** Tricks on or off in Free Race, and in Time Attack the list of ghosts. */
  toggle(): void;
}

/** What the poster says over the name of the venue. */
const BILLING: Record<VariantId, string> = {
  standard: 'LIVE AND LOUD!',
  reverse: 'BACK TO FRONT!',
  night: 'THE LATE SHOW!',
  extended: 'THE LONG VERSION!',
};
const MARKS: Record<NonNullable<Mark>, string> = { finish: 'PLAYED', win: 'WON' };

/** The variant `step` places down the list, wrapping round. */
export function nextVariant(venue: VenueDef, variant: VariantId, step: number): VariantId {
  const variants = variantsOf(venue);
  return variants[(variants.indexOf(variant) + step + variants.length) % variants.length];
}

/** A record and the face of whoever holds it. */
class RecordCard {
  private face: HTMLElement;
  private time: Readout;
  private driver: Readout;
  private unaided: Readout;
  /** Whose face it is: '' for nobody's, undefined before the first. */
  private shown: string | undefined;

  constructor(parent: HTMLElement, label: string) {
    const card = el('rr-holder', parent);
    this.face = el('rr-holder-face', card);
    const words = el('rr-holder-words', card);
    el('rr-label', words, label);
    this.time = new Readout('rr-time', words);
    this.driver = new Readout('rr-holder-name', words);
    this.unaided = new Readout('rr-holder-name rr-holder-unaided', words);
  }

  /** `unaided` is the best without help, for a record that was set with it. */
  set(roster: GameView['roster'], time: number | null, id: string | null, manual: boolean, helped: boolean, unaided: number | null): void {
    this.time.set(formatTime(time));
    this.driver.set(time === null ? 'UP FOR GRABS' : holder(roster, id, manual, helped) || 'NAME WITHHELD');
    this.unaided.set(helped ? `NO HELP ${formatTime(unaided)}` : '');
    this.unaided.el.hidden = !helped;
    const face = id ?? '';
    if (face === this.shown) return;
    this.shown = face;
    this.face.classList.toggle('rr-nobody', id === null);
    if (id === null) this.face.textContent = '?';
    else this.face.innerHTML = portrait(id, true);
  }
}

/**
 * Where to race, as a tour poster: the venues in a strip, each with a pip per variant for how the player did, and
 * below them the bill for the one picked, with its map, records and a ticket for every variant.
 */
export class VenueScreen {
  private stops = new Map<string, { stop: HTMLElement; pips: HTMLElement }>();
  private poster: HTMLElement;
  private billing: Readout;
  private name: Readout;
  private blurb: Readout;
  private length: Readout;
  private laps: Readout;
  private map: TrackMap;
  private go: Readout;
  private toggle: Readout;
  private year: Readout;
  private tickets: HTMLElement;
  private bestLap: RecordCard;
  private bestTotal: RecordCard;
  private variant: VariantId;
  /** What was last filled in. */
  private shown: { track: GameView['track'] | null; venueLog: GameView['venueLog'] | null } = { track: null, venueLog: null };

  constructor(root: HTMLElement, { venues, variant, track }: GameView, private actions: VenueActions) {
    this.variant = variant;
    const screen = mark(el('rr-screen rr-venues', root), 'region', 'Venues');
    const head = el('rr-tour-head', screen);
    mark(el('rr-headline', head, 'THE GLAMOUR PRIX'), 'heading');
    this.year = new Readout('rr-tour-year', head);

    const dates = el('rr-stops', screen);
    keyCaps(el('rr-venue-keys', dates), CAPS.steer);
    venues.forEach(({ id, name }, i) => {
      const stop = button('rr-stop', dates, () => actions.select(...nextVenue(venues, { venue: venues[i], variant: this.variant }, 0)));
      el('rr-stop-number', stop, String(i + 1));
      const words = el('rr-stop-words', stop);
      el('rr-stop-name', words, name.toUpperCase());
      this.stops.set(id, { stop, pips: el('rr-stop-marks', words) });
    });

    const poster = (this.poster = el('rr-poster', screen));
    this.map = new TrackMap(el('rr-poster-map', poster), track, true);
    const words = el('rr-poster-words', poster);
    this.billing = new Readout('rr-poster-billing', words);
    this.name = new Readout('rr-venue-name', words);
    this.blurb = new Readout('rr-venue-blurb', words);
    const facts = el('rr-facts', words);
    this.length = new Readout('rr-fact', facts);
    this.laps = new Readout('rr-fact', facts);
    const records = el('rr-holders', words);
    this.bestLap = new RecordCard(records, 'BEST LAP');
    this.bestTotal = new RecordCard(records, 'BEST RACE');
    const booth = el('rr-variants', poster);
    keyCaps(el('rr-venue-keys', booth), CAPS.livery);
    this.tickets = el('rr-variant-list', booth);

    const foot = el('rr-venue-foot', screen);
    this.go = prompt(el('rr-prompt-main', foot), CAPS.confirm, 'RACE!', actions.race);
    const prompts = el('rr-prompts', foot);
    this.toggle = prompt(prompts, CAPS.transmission, '', actions.toggle);
    prompt(prompts, CAPS.back, 'DRIVERS', actions.back);
  }

  update({ venues, venue, variant, track, records, roster, venueLog, ready, tricksOn, mode, ghostPick }: GameView): void {
    const alone = mode === 'timeAttack';
    this.year.set(alone ? 'TIME ATTACK' : 'FREE RACE');
    this.go.set(ready ? 'RACE!' : 'LOADING...');
    this.toggle.set(alone ? `GHOST: ${ghostPick ? KIND_NAMES[ghostPick.kind] : 'NONE'}` : tricksOn ? 'TRICKS: ON' : 'TRICKS: OFF');
    this.bestLap.set(roster, records.bestLap, records.bestLapDriver, records.bestLapManual, records.bestLapHelped, records.unaided.bestLap);
    this.bestTotal.set(roster, records.bestTotal, records.bestTotalDriver, records.bestTotalManual, records.bestTotalHelped, records.unaided.bestTotal);
    this.variant = variant;
    const { shown } = this;
    if (track === shown.track && venueLog === shown.venueLog) return;
    this.shown = { track, venueLog };

    for (const v of venues) {
      const { stop, pips } = this.stops.get(v.id)!;
      stop.ariaPressed = String(stop.classList.toggle('rr-picked', v === venue));
      pips.replaceChildren();
      for (const ticket of ticketsFor(v, venueLog)) {
        if (!ticket.onSale) continue;
        const pip = el('rr-mark', pips);
        pip.dataset.mark = ticket.mark ?? '';
        pip.classList.toggle('rr-here', v === venue && ticket.variant === variant);
      }
    }

    this.tickets.replaceChildren();
    for (const { variant: v, onSale, mark } of ticketsFor(venue, venueLog)) {
      const ticket = button('rr-variant', this.tickets, () => this.actions.select(venue.id, v));
      ticket.ariaPressed = String(ticket.classList.toggle('rr-picked', v === variant));
      ticket.disabled = !onSale;
      el('rr-variant-name', ticket, v.toUpperCase());
      const stub = el('rr-variant-stub', ticket);
      if (mark) el('rr-mark', stub).dataset.mark = mark;
      stub.append(onSale ? (mark ? MARKS[mark] : 'ADMIT ONE') : 'NOT ON SALE');
    }

    if (track === shown.track) return;
    this.poster.dataset.colours = String(venues.indexOf(venue) % 4);
    this.poster.dataset.variant = variant;
    this.billing.set(BILLING[variant]);
    this.name.set(venue.name.toUpperCase());
    this.name.el.style.setProperty('--size', `${posterSize(venue.name).toFixed(2)}em`);
    this.blurb.set(venue.blurb);
    this.length.set(`${(track.length / 1000).toFixed(1)} KM`);
    this.laps.set(`${track.def.laps} LAPS`);
    this.map.setTrack(track);
    replay(this.poster, 'rr-paste');
  }
}
