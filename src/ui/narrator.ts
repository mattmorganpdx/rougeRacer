import type { EventBus } from '../core/events';
import type { GameView } from '../core/game';
import type { DriverDef } from '../race/roster';
import { CAST } from './cast';
import { el } from './dom';
import { BANDS } from './field';
import { ordinal } from './format';
import { ghostVerdict } from './ghost-text';
import { headline } from './view';

const lower = (text: string) => text.toLowerCase();

/** 1 minute 5.4 seconds */
export function spokenTime(seconds: number): string {
  const tenths = Math.round(seconds * 10);
  const minutes = Math.floor(tenths / 600);
  const rest = `${(tenths % 600) / 10} seconds`;
  return minutes === 0 ? rest : `${minutes} minute${minutes === 1 ? '' : 's'} ${rest}`;
}

export function describeDriver({ id, name, band, car }: DriverDef, livery: string): string {
  const { speed, acceleration, handling, drift } = car.ratings;
  const part = CAST[id] ? `, ${lower(CAST[id].instrument)}` : '';
  return `${name} of the ${lower(BANDS[band])}${part}. Drives ${car.name.replace(/^The /, 'the ')}: speed ${speed}, acceleration ${acceleration}, handling ${handling}, drift ${drift}, out of 5. Livery: ${livery}.`;
}

export function describeVenue({ venue, variant, track, records }: Pick<GameView, 'venue' | 'variant' | 'track' | 'records'>): string {
  const best = records.bestLap === null ? 'No lap record yet.' : `Best lap ${spokenTime(records.bestLap)}.`;
  return `${venue.name}, ${variant}. ${track.def.laps} laps of ${(track.length / 1000).toFixed(1)} kilometres. ${best} ${venue.blurb}`;
}

export function describeResult({ lastResult, lastGhost, driver, roster, tour, mode }: Pick<GameView, 'lastResult' | 'lastGhost' | 'driver' | 'roster' | 'tour' | 'mode'>): string {
  if (!lastResult) return '';
  const { outcome, position, total, totalTime, bestLap, totalRecord, lapRecord, unaidedRecord } = lastResult;
  const place = total > 1 ? ` ${ordinal(position)} of ${total}` : '';
  const parts = [
    lower(headline(lastResult, driver)),
    outcome === 'finish' ? `${driver.name} finished${place} in ${spokenTime(totalTime)}.` : `${driver.name} ran out of time${place && `,${place}`}.`,
    bestLap === null ? '' : `Best lap ${spokenTime(bestLap)}.`,
    lastGhost ? `${lower(ghostVerdict(lastGhost, roster))}.` : '',
    totalRecord ? 'A new race record.' : unaidedRecord ? 'The best race without help.' : lapRecord ? 'A new lap record.' : '',
    mode === 'tour' && tour ? `On tour: ${ordinal(tour.standings.find((s) => s.id === driver.id)?.position ?? 0)} in the standings.` : '',
  ];
  return parts.filter(Boolean).join(' ');
}

/** Says what the menus show by lighting it up, for a screen reader. The race is told by Rex and SYNTHIA, in a voice of their own. */
export class Narrator {
  private live: HTMLElement;

  constructor(bus: EventBus, root: HTMLElement, game: GameView) {
    this.live = el('rr-live-text', root);
    this.live.setAttribute('aria-live', 'polite');
    const driver = () => {
      const { driver, livery } = game;
      const worn = driver.liveries.find((l) => l.id === livery);
      this.say(describeDriver(driver, `${worn?.name ?? livery}${game.isUnlocked(livery) ? '' : ', locked'}`));
    };
    bus.on('driverSelected', driver);
    bus.on('liverySelected', driver);
    bus.on('venueSelected', () => game.phase === 'venue' && this.say(describeVenue(game)));
    bus.on('phase', ({ phase }) => {
      if (phase === 'title') this.say('Rouge Racer. Free race, time attack, tour or options.');
      if (phase === 'select') driver();
      if (phase === 'venue') this.say(describeVenue(game));
      if (phase === 'paused') this.say('Paused. Resume.');
      if (phase === 'replay') this.say('The race again.');
      // Behind the event, once everything there is to say about it has been worked out.
      if (phase === 'results') queueMicrotask(() => this.say(describeResult(game)));
    });
    bus.on('stopAnnounced', ({ stop }) => this.say(`Stop ${stop + 1} of the tour: ${describeVenue(game)}`));
    bus.on('tourFinished', ({ place, cut }) => this.say(cut ? 'The tour has been cut short.' : `The tour is over: ${ordinal(place)}.`));
    bus.on('bonusGraded', ({ grade, points }) => this.say(`Grade ${grade}.${points > 0 ? ` ${points} tour points.` : ''}`));
    bus.on('unlock', ({ driver: id, livery }) => {
      const name = game.roster.find((d) => d.id === id)?.liveries.find((l) => l.id === livery)?.name;
      queueMicrotask(() => this.say(`${this.live.textContent} New livery: ${name}.`));
    });
  }

  say(text: string): void {
    this.live.textContent = text;
  }
}
