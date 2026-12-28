import type { StingerName } from '../audio/stingers';
import type { Leaflet } from './reader';
import { type Choice, CHOICES, type Level, type OptionValues, type Switch } from '../core/options';

interface Said {
  label: string;
  /** What it is for, while it is highlighted. */
  help: string;
}

export type OptionRow = Said &
  (
    | { kind: 'switch'; name: Switch }
    | { kind: 'choice'; name: Choice; words: readonly string[] }
    /** `cue` is what to play after a change, to hear what it has come to. */
    | { kind: 'level'; name: Level; cue?: StingerName }
    | { kind: 'timing' }
    | { kind: 'fullscreen' }
    | { kind: 'forget' }
    | { kind: 'read'; leaflet: Leaflet }
  );

/** Names of the choices, checked against what there is to choose. */
const choice = <K extends Choice>(name: K, label: string, words: Record<OptionValues[K] & string, string>, help: string): OptionRow => ({
  kind: 'choice', name, label, help, words: CHOICES[name].map((c) => words[c as OptionValues[K] & string]),
});

/** Every option but the keys and buttons, by page. To add one: a line in `core/options.ts`, and one here. */
export const PAGES: readonly { title: string; rows: readonly OptionRow[] }[] = [
  {
    title: 'SOUND',
    rows: [
      { kind: 'switch', name: 'muted', label: 'MUTE', help: 'No sound at all. Everything you would have heard is on the screen as well.' },
      { kind: 'level', name: 'musicVolume', label: 'MUSIC', help: 'The songs.' },
      { kind: 'level', name: 'effectsVolume', label: 'EFFECTS', cue: 'checkpoint', help: 'Engines, tyres, knocks and signals.' },
      { kind: 'switch', name: 'voices', label: 'VOICES', help: 'Rex and SYNTHIA out loud, saying what the captions say, more or less. Off, you can still read them.' },
      { kind: 'level', name: 'voiceVolume', label: 'REX & SYNTHIA', cue: 'bulletin', help: 'How loud the two of them are when they have something to say.' },
      choice('commentary', 'COMMENTARY', { highlights: 'HIGHLIGHTS', full: 'FULL', off: 'OFF' }, 'How much Rex and SYNTHIA say about a race, out loud and in captions: what matters, everything, or nothing from countdown to results.'),
      { kind: 'timing', label: 'TIMING', help: 'For the Music Videos. If you hear the beat after you see it, as with some wireless headphones, turn it up.' },
    ],
  },
  {
    title: 'PICTURE',
    rows: [
      { kind: 'switch', name: 'reducedFlashing', label: 'REDUCED FLASHING', help: 'Nothing flashes or blinks, and Showtime is a steady glow.' },
      { kind: 'switch', name: 'reducedMotion', label: 'REDUCED MOTION', help: 'The camera does not shake, tilt or lunge, and screens fade instead of sliding.' },
      choice('camera', 'CAMERA', { standard: 'STANDARD', close: 'CLOSE', far: 'FAR' }, 'How far behind the car it is. There is a key for it in a race.'),
      choice('replayCamera', 'REPLAYS', { tv: 'TV CAMERAS', chase: 'FROM BEHIND' }, 'The view of a race you watch again. The camera key changes it there.'),
      choice('quality', 'DETAIL', { auto: 'AUTO', high: 'HIGH', medium: 'MEDIUM', low: 'LOW' }, 'Less of it is easier on an old machine: fewer fans, trees and sparks. Auto goes down by itself if the picture stutters.'),
      { kind: 'fullscreen', label: 'FULL SCREEN', help: 'Takes the browser out of the picture.' },
    ],
  },
  {
    title: 'READING',
    rows: [
      choice('captionSize', 'CAPTIONS', { normal: 'NORMAL', large: 'LARGE', huge: 'HUGE' }, 'The size of what Rex and SYNTHIA say.'),
      { kind: 'level', name: 'captionBackground', label: 'BEHIND THEM', help: 'How solid the cards behind the captions are.' },
      { kind: 'switch', name: 'highContrast', label: 'HIGH CONTRAST', help: 'White and yellow on solid black, for everything you read in a race.' },
      { kind: 'switch', name: 'colourSafe', label: 'SHAPES FOR COLOURS', help: 'A shape for every band, and a sign wherever a colour tells you something.' },
      choice('units', 'SPEED', { kmh: 'KM/H', mph: 'MPH' }, 'What the speedometer reads.'),
    ],
  },
  {
    title: 'DRIVING',
    rows: [
      choice('steeringAssist', 'STEERING HELP', { off: 'OFF', light: 'LIGHT', strong: 'STRONG' }, 'Keeps you off the walls and catches a slide. The stronger it is, the less there is left to do.'),
      { kind: 'switch', name: 'autoAccelerate', label: 'AUTO GAS', help: 'The gas is down whenever the brake is not. Tap the brake and steer to drift.' },
      choice('transmission', 'GEARS', { automatic: 'AUTOMATIC', manual: 'MANUAL' }, 'For the next race. In a manual, change when the light comes on.'),
      choice('touchLayout', 'TOUCH', { buttons: 'BUTTONS', drag: 'DRAG', tilt: 'TILT' }, 'Buttons for everything; or drag a thumb to steer, or tilt the phone like a wheel, and the gas looks after itself.'),
    ],
  },
  {
    title: 'GAME',
    rows: [
      { kind: 'read', leaflet: 'how', label: 'HOW TO PLAY', help: 'What the clock, the meter and the tricks are about. It takes a minute.' },
      choice('story', 'STORY', { new: 'NEW ONLY', all: 'ALL OF IT', off: 'NONE' }, 'What is told backstage before a stop of the tour: only what you have not heard, everything, or nothing.'),
      { kind: 'forget', label: 'RESET RECORDS', help: 'Forgets every best lap and best race, and the ghosts of them. What you have won and unlocked stays.' },
      { kind: 'read', leaflet: 'credits', label: 'CREDITS', help: 'Everybody who was there.' },
    ],
  },
];
