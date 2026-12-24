import { insist } from '../core/insist';
import { findDriver, rivalsOf } from '../race/roster';
import type { VariantId } from '../track/types';
import { both, rex, synthia } from './beats';
import type { McBank, McBeat, McFacts, McSlot, VenueBank } from './types';

export const MAX_LINE_LENGTH = 60;

/** Those who do things to the player without being in the race. */
const OFFICES: Readonly<Record<string, string>> = { derek: 'Derek' };

const PLACES = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth'];

/** Puts names and numbers into a line, with a capital where a sentence begins with one. */
export function fillLine(text: string, { rival, place, speed, driver, livery }: McFacts): string {
  const words: Record<string, string | undefined> = {
    rival: findDriver(rival)?.name ?? OFFICES[rival ?? ''] ?? rival ?? undefined,
    place: place === undefined ? undefined : (PLACES[place - 1] ?? `number ${place}`),
    speed: speed === undefined ? undefined : `${Math.round(speed * 3.6)} km/h`,
    driver: findDriver(driver)?.name ?? driver,
    livery,
  };
  return text.replace(/\{(\w+)\}/g, (token, key: string, at: number) => {
    const word = words[key];
    if (word === undefined) return token;
    const begins = at === 0 || /[.!?] $/.test(text.slice(0, at));
    return begins ? word[0].toUpperCase() + word.slice(1) : word;
  });
}

/**
 * Voice guide. Rex: feelings first, facts never, always one thought away from Jess (or Glim).
 * SYNTHIA: exact, unhurried, no exclamation marks. She knows the secret and never says it.
 *
 * These have to be true wherever the race is, by day or by night, so they never mention the scenery, the weather or a
 * particular corner: that is for `VENUE_LINES`.
 *
 * They also have to be true whoever the player is, so they never call the player by name, by "she" or by what they drive,
 * and Rex takes no side. Who is driving decides what is added: `BAND_LINES` has him cheer or suffer, `PLAYER_LINES` is
 * about one driver, `PRESENCE_LINES` needs a driver to be in the race, and `lines-field.ts` is about which bands are. Glim's
 * name only comes up here off the track and in the sets about her as a rival.
 *
 * `{rival}` is only filled in for `contact`, `rivalWin`, `rivalHome`, `leadLost.misfires`, `leadLost.zingers` and the sets about one rival;
 * `{speed}` for `contact`; `{place}` for changes of place and endings (the player's), and `rivalHome` (the rival's);
 * `{driver}` and `{livery}` for `unlock`. For the tour and the tricks, see `lines-tour.ts` and `tricks/`.
 * `contact.own` lines are for when the player did the hitting. The other `contact` sets also cover the bumps that were
 * nobody's fault in particular: Rex may accuse, but SYNTHIA may not agree.
 */
export const LINES = {
  titleIdle: [
    both('Glim never does interviews. Jess says to let it go.', 'Jess gives excellent advice.'),
    both('Jess is missing the race again. Every time!', 'She is closer than you think, Rex.'),
    both('Is this mic on? Synthia, is this mic on?', 'It has been on since lunch.'),
    both('I got Glim flowers. And Jess flowers. Same flowers.', 'An efficient choice.'),
    both('Seventy thousand fans and one very nervous host!', 'Your pulse is also on the broadcast.'),
    synthia('The engine is warm. The hair is ready. Press start.'),
    synthia('I have simulated this race nine thousand times. Shall we?'),
  ],
  // All of these are in `VENUE_LINES`. Said on the venue screen, about the venue the highlight is on.
  venueIntro: [],
  // Singles only: these have to fit inside the three-second lights sequence.
  countdown: [
    rex('Engines up, hair up, here we go!'),
    rex('Stage lights are hot! So are my palms!'),
    rex('Nobody blink! I always blink!'),
    synthia('Lights in sequence. Breathe out on one.'),
    synthia('Grid clear. Crowd loud. Rex, sit down.'),
    synthia('All systems lit. Even the decorative ones.'),
  ],
  raceStart: [
    both('Listen to that crowd!', 'One hundred and nine decibels. Mostly you.'),
    rex('Go go go! Sorry. Professional voice. GO!'),
    synthia('Clean launch. The clock is now your rival.'),
  ],
  firstDrift: [
    both("The back end's overtaking the front end!", 'Only briefly. It has manners.'),
    both("Oh, that's a slide! That's a real slide!", 'Rex has dropped his clipboard.'),
    both("That's not the direction the car is pointing!", 'It is the direction that matters.'),
    synthia('First slide logged. Glam is accumulating.'),
    synthia('Lift, turn, throttle. Textbook. I wrote the textbook.'),
  ],
  longDrift: [
    both('Still sliding! Somebody check on the tyres!', 'The tyres have accepted this.'),
    both("Hold it! Hold it! I'm holding my breath!", 'Please do not. You have a show to host.'),
    rex("That's not a corner, that's a guitar solo!"),
    synthia('Angle steady. Speed steady. Rex, unsteady.'),
  ],
  driftWall: [
    both('Beautiful, beautiful, beautiful, WALL!', 'Three out of four.'),
    both('I looked away for one second!', 'The wall did not.'),
    synthia('The drift was excellent. The wall disagreed.'),
    synthia('That exit was slightly wider than the road.'),
  ],
  wallHit: [
    both('That barrier came out of nowhere!', 'It has been there since 1961.'),
    rex("Careful! That paint's still wet!"),
    synthia('The wall is undamaged. Thank you for asking.'),
    synthia('Contact. Some glam has fallen off.'),
    synthia('Walls: quicker to pass than to meet.'),
  ],
  checkpoint: [
    both('Checkpoint! Time on the clock!', 'You are welcome.'),
    both('Right through the middle of the gate!', 'The gate is me. It tickled.'),
    both('More time! I love more time!', 'Everyone does. Do not waste it.'),
    synthia('Gate cleared. Seconds added. Spend them well.'),
    synthia('I drew that gate myself. Kind of you to use it.'),
  ],
  lowTime: [
    both("The clock's gone red! Why is it red?", 'It ran out of the other colours.'),
    both("I can't look! Tell me when it's over!", 'Quite soon, at this rate.'),
    synthia('Seconds are now a luxury item.'),
    synthia('Time is short. I suggest the loud pedal.'),
  ],
  lapComplete: [
    rex('One more in the books! I need a bigger book!'),
    synthia('Lap recorded. The next one may be faster.'),
    synthia('Lap complete. Hair displacement: minimal.'),
  ],
  bestLap: [
    synthia('A new best. Your previous self sends regards.'),
    both('A new best lap! Where did that time COME from?', 'The corners. They had been keeping it.'),
    synthia('A new best lap. The old one has been told gently.'),
  ],
  'bestLap.fastest': [
    both('Nobody out there has gone that fast! NOBODY!', 'I have checked all nine. Nobody has.'),
    synthia('Fastest lap of the race. I have underlined it.'),
  ],
  finalLap: [
    both('Final lap! Everything louder!', 'I have adjusted everything.'),
    both("Last lap! I'm standing on my chair!", 'It is a swivel chair, Rex.'),
    synthia('One lap remains. Make it the encore.'),
    synthia('Final lap. Caution is no longer cost-effective.'),
  ],
  glamFull: [
    both("The meter's full! It's glowing at me!", 'It is glowing at everyone.'),
    both("That's maximum glam! Is that safe?", 'Safe was not in the brief.'),
    synthia('Glam at one hundred per cent. Do press the button.'),
    synthia('Meter full. I have stars waiting.'),
  ],
  showtime: [
    both('I can taste colours!', 'That will pass in three seconds.'),
    both('There are stars on the ROAD!', 'I put them there.'),
    rex("The whole track's lit up! I'M lit up!"),
    synthia('Projectors to full. Do try to keep up, Rex.'),
    synthia('This is my favourite part. Tell no one.'),
  ],
  finish: [
    both("That's the show, folks! What a drive!", 'The lighting was also very good.'),
    both("I'm not crying! It's the hairspray!", 'It is both.'),
    synthia('Finish confirmed. The stage is yours tonight.'),
    synthia('Chequered flag. The encore begins at nine.'),
  ],
  newRecord: [
    both("That's a RECORD! Somebody frame the CLOCK!", 'I would rather it stayed on the wall.'),
    synthia('The record is yours. I have retired the old one.'),
    synthia('A new record. I shall pretend I predicted it.'),
  ],
  timeUp: [
    both("That's all the time we've got, folks!", 'Literally.'),
    both('Cut to commercial! Cut to ANYTHING!', 'Now showing: hairspray.'),
    synthia('Time has expired. The hair has not.'),
    synthia('Out of seconds. I can always count again.'),
  ],

  // Field races. The three-second limit applies to these countdowns too.
  'countdown.grid': [
    synthia('The Misfires passed inspection. The inspector retired.'),
    synthia('Nine cars. Statistically, somebody will be ninth.'),
    rex('Every car is HERE! Every hairdo is HERE!'),
  ],
  // For a change of driver since the last race; otherwise it is `countdown.grid` or `countdown.retry`.
  'countdown.pick': [
    synthia('Driver confirmed. I have adjusted the seat.'),
    rex("We have a driver! I'm announcing it with my ARMS!"),
  ],
  'countdown.retry': [
    rex("Again! We're going again! I never sat down!"),
    rex('Take two! Nobody saw take one! Everybody saw it!'),
    synthia('Once more. The grid remembers nothing. I do.'),
    synthia('Places, everyone. Rex, that one is not yours.'),
  ],
  'raceStart.field': [
    both("Derek Payola's waving from the stewards' box!", 'Not a steward. There is, however, a key.'),
    synthia('Lights out. Eight cars ahead. All of them passable.'),
  ],

  'finish.win': [
    synthia('Victory confirmed. Tonight, everyone else opens for you.'),
    both("We have a WINNER! I've gone hoarse!", 'It is an improvement.'),
  ],
  'finish.podium': [
    synthia('Classified {place}. The cameras would like a smile.'),
  ],
  'finish.midfield': [
    both("It felt faster than that! Didn't it feel fast?", 'It felt like {place}. I have sensors.'),
    rex('No trophy, but the hair held! THE HAIR HELD!'),
    synthia('Classified {place}. Tonight, an opening act.'),
  ],
  'finish.last': [
    both("They'd started packing up the stage!", 'I kept one light on.'),
    synthia('Classified last. You had the crowd to yourself.'),
  ],
  // A best time that did not win. Follows a `finish` line.
  'newRecord.beaten': [
    both('Fastest race of your LIFE! And yet! AND YET!', 'And yet, {place}. Both go in the book.'),
    both("And it's a personal best! Frame it!", 'A small frame. Others were quicker.'),
    synthia('Also a personal record. The field had other plans.'),
  ],
  'timeUp.podium': [
    synthia('Stopped in {place}. Fast, but not soon.'),
  ],
  'timeUp.midfield': [
    both('Stopped in {place}! There was still road LEFT!', 'A good deal of it. The seconds ran out first.'),
    synthia('Time, in {place}. Not first, not last, not finished.'),
  ],
  'timeUp.last': [
    synthia('Last, and late. At least they agree.'),
  ],

  unlock: [
    both('New paint! {driver} has new PAINT!', 'It is called {livery}. I had been hiding it.'),
    both('A new livery! Can I touch it?', 'It is {livery}. It is also still wet.'),
    rex('{driver} in {livery}! I need a new JACKET!'),
    synthia('Unlocked for {driver}: {livery}. It suits the car.'),
  ],
} as McBank as Record<McSlot, McBeat[]>;

/** How likely a beat is to be picked over its neighbours: the more it is about this driver or this place, the more. */
const WEIGHTS = new Map<McBeat, number>();
const weigh = (banks: McBank[], weight: number) => {
  for (const beat of banks.flatMap((bank) => Object.values(bank)).flat()) WEIGHTS.set(beat, weight);
};
const linesOf = (banks: readonly VenueBank[]) => banks.map((b) => b.lines);

/** `PLAYER_LINES` and the rest of the bank, once they are here. */
let players: Readonly<Record<string, McBank>> = {};
let more: Pick<typeof import('./lines-more'), 'BAND_LINES' | 'EXTRA_LINES' | 'CLASSIC_LINES' | 'ZINGERS_THERE' | 'PRESENCE_LINES' | 'VENUE_LINES' | 'ANYWHERE'> | null = null;

/** Most of the bank is in files of their own, as nobody needs it on the title. Until they have come, `linesFor` does without. */
export async function loadLines(): Promise<void> {
  const [who, rest, rivals] = await Promise.all([
    insist('lines about each driver', () => import('./lines-players')),
    insist('lines about the bands', () => import('./lines-more')),
    insist('lines about the others', () => import('./lines-rivals')),
  ]);
  players = who.PLAYER_LINES;
  more = rest;
  Object.assign(LINES, rest.LATER, rivals.RIVAL_LINES);
  const venueBanks = [...Object.values(rest.VENUE_LINES).flat(), ...rest.ANYWHERE];
  weigh(linesOf(venueBanks.filter((b) => !b.player)), 2);
  weigh(linesOf(venueBanks.filter((b) => b.player)), 4);
  weigh([...Object.values(rest.BAND_LINES), ...Object.values(rest.CLASSIC_LINES), rest.ZINGERS_THERE, ...Object.values(rest.PRESENCE_LINES)], 2);
  weigh(Object.values(players), 4);
}

export const weightOf = (beat: McBeat): number => WEIGHTS.get(beat) ?? 1;

/** The keys to look under for a slot, in any bank but `LINES`. */
function keysFor(slot: McSlot): (keyof McBank)[] {
  const [category, variant] = slot.split('.');
  if (slot === 'raceStart.field' || category === 'timeUp') return [...new Set([slot, category as McSlot])];
  // How Rex takes a trick depends more on who it is done to than on which it is.
  if (variant && /^trick/.test(category)) return [slot, category as McSlot];
  const band = findDriver(variant)?.band;
  return band ? [slot, `${category}.${band}` as keyof McBank] : [slot];
}

/** Where a race is, by venue id. */
export interface McPlace {
  venue: string;
  variant: VariantId;
}

/** What can only be said here, with this driver. */
function venueLines(player: string | null, { venue, variant }: McPlace): McBank[] {
  const holds = (b: VenueBank) => (b.variants?.includes(variant) ?? true) && (b.player ?? player) === player;
  return more ? linesOf([...(more.VENUE_LINES[venue] ?? []), ...more.ANYWHERE].filter(holds)) : [];
}

/**
 * Everything that can be said with this driver as the player, alone on the road or in a field: against these rivals, by id, or
 * the usual ones. Without a `place`, only what holds anywhere.
 */
export function linesFor(player: string | null, field = false, place?: McPlace, rivals: readonly string[] = rivalsOf(player ?? '').map((d) => d.id)): Record<McSlot, McBeat[]> {
  const band = findDriver(player)?.band;
  const racing = field ? [player ?? '', ...rivals] : [player ?? ''];
  const zingers = racing.some((id) => findDriver(id)?.band === 'zingers');
  const company = field && band ? (zingers ? more?.ZINGERS_THERE : more?.CLASSIC_LINES[band]) : undefined;
  const banks = [more?.EXTRA_LINES, band && more?.BAND_LINES[band], company, players[player ?? ''], ...racing.map((id) => more?.PRESENCE_LINES[id]), ...(place ? venueLines(player, place) : [])];
  const slots = Object.entries(LINES) as [McSlot, McBeat[]][];
  return Object.fromEntries(
    slots.map(([slot, beats]) => {
      const keys = keysFor(slot);
      return [slot, [...beats, ...banks.flatMap((bank) => keys.flatMap((key) => bank?.[key] ?? []))]];
    }),
  ) as Record<McSlot, McBeat[]>;
}
