import type { EventBus } from '../core/events';
import type { Game } from '../core/game';
import { STEP } from '../core/loop';
import { Commentary } from '../mc/commentary';
import { loadLines } from '../mc/lines';
import { championLine, endingFor, storyFor, tauntFor } from '../mc/story';
import { findDriver, ROSTER } from '../race/roster';
import { playTour, type TourJob } from './tour-run';

await loadLines();

export interface Said {
  /** Index of the stop, or 12 after the last. */
  stop: number;
  where: 'story' | 'hub' | 'race' | 'results' | 'video' | 'end';
  who: string;
  text: string;
}

/** Everything there is to read in a whole tour, in order: backstage, what the rival calls across, what the MCs say, and the end. */
export function readTour(job: TourJob): Said[] {
  const said: Said[] = [];
  let game!: Game;
  let mc!: Commentary;
  let stop = 0;
  const add = (where: Said['where'], who: string, text: string) => said.push({ stop, where, who, text });
  const begin = (g: Game, bus: EventBus) => {
    game = g;
    mc = new Commentary(bus, { venue: g.venue.id, variant: g.variant, laps: g.track.def.laps, total: g.racers.length });
    mc.onCaption((c) => {
      if (!c) return;
      const { phase } = game;
      add(phase === 'bonus' ? 'video' : phase === 'results' ? 'results' : phase !== 'tour' ? 'race' : game.tour?.next ? 'hub' : 'end', c.who, c.text);
    });
    bus.on('stopAnnounced', (e) => {
      stop = e.stop;
      const tour = game.tour!;
      const rival = findDriver(tour.rival);
      for (const { lines } of storyFor(tour, ROSTER)) for (const { who, text } of lines) add('story', who === 'rival' ? rival!.name : who, text);
      if (rival) add('hub', rival.name, tauntFor(tour, ROSTER));
    });
    bus.on('tourFinished', () => {
      stop = 12;
      const { outcome, standings, state } = game.tour!;
      const { headline, tale } = endingFor(outcome!, findDriver(state.driver)!);
      add('end', `${outcome!.place}`, `${headline} ${tale}`);
      const champion = findDriver(standings[0].id)!;
      add('end', champion.name, championLine(champion));
    });
  };
  playTour(job, { begin, step: () => mc.update(STEP), linger: 12 });
  return said;
}
