import type { DriverDef } from '../race/roster';

/** What the line-up card says about a driver (GDD §2), beyond what the roster knows. */
export interface CastNotes {
  instrument: string;
  /** In their own words. Has to fit three lines under the portrait. */
  bio: string;
}

export const CAST: Readonly<Record<string, CastNotes>> = {
  glim: { instrument: 'LEAD VOCALS', bio: 'Jess Bright? Never met her. We are simply never in the same room.' },
  kit: { instrument: 'KEYTAR', bio: 'I write the songs. I also need a bucket. Usually on the same lap.' },
  azure: { instrument: 'LEAD GUITAR', bio: 'I built all five of our cars. Kindly stop hitting things with them.' },
  shay: { instrument: 'BASS', bio: 'Go in sideways. I painted that side, and people should see it.' },
  rev: { instrument: 'DRUMS', bio: 'Won my seat in a drum-off. Then in a drag race, in case anyone blinked.' },
  razz: { instrument: 'LEAD VOCALS', bio: 'My family owns the front row. You appear to be parked in it.' },
  moxie: { instrument: 'BASS', bio: 'Read the rulebook twice. It never says I have to brake.' },
  squall: { instrument: 'KEYTAR', bio: 'Sorry in advance. And sorry again about turn one.' },
  cortina: { instrument: 'SAXOPHONE', bio: 'The Duchess has been in my family for simply weeks.' },
  ruckus: { instrument: 'LEAD WHISPERS', bio: 'Whoever is winning, I am against it. If it is me, I have grown.' },
  velour: { instrument: 'DRUM MACHINE', bio: 'I press the button once a night. The rest of you are busking.' },
  fugue: { instrument: 'THEREMIN', bio: 'One never touches it. The instrument, the wheel, other people.' },
};

/** Relative luminance, 0 to 1. */
export function luminance(color: number): number {
  const [r, g, b] = [16, 8, 0].map((shift) => {
    const c = ((color >> shift) & 255) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * The colour that stands for a driver on screen: the car's, unless that would be lost against the ink outlines or the
 * white lettering, in which case its trim.
 */
export function signature({ body, accent }: DriverDef['colors']): number {
  const light = luminance(body);
  return light > 0.08 && light < 0.8 ? body : accent;
}
