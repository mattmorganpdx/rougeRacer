import type { ByDriver, Taunts } from './types';

/** Short enough for three lines next to a face. Somebody can be the rival for most of a tour, so there are a few of each. */
export const TAUNTS: ByDriver<Taunts> = {
  glim: {
    ahead: ['Come and get me. I left the lights on.', 'The view from up here is very pink.', 'Follow the sparkle. Try to keep up.', 'I saved you a seat. Behind me.'],
    behind: ['Right behind you. Check for glitter.', "Keep my spot warm. I'll want it back.", 'I do my best work from the wings.', "You'll hear me first. Then see me."],
  },
  kit: {
    ahead: ["You rhyme with 'behind me'. Sort of.", "Don't rush me. I get queasy.", 'Being ahead settles my stomach.', 'I left a chorus on your windscreen.'],
    behind: ["I'm small, not slow. Look down.", "I'm writing you a farewell verse.", 'Every good song has a comeback.', 'Wave if you see me. You will.'],
  },
  azure: {
    ahead: ['I tuned this myself. It shows.', "Bring a toolbox. You'll need it.", 'You can have my old spark plugs.', 'Your exhaust is telling on you.'],
    behind: ['I can hear your engine worrying.', 'Catching you is just maintenance.', 'I give that gearbox two more laps.', 'Enjoy the lead. I have a spanner.'],
  },
  shay: {
    ahead: ["Take notes. I'll be sideways.", 'Ahead of the fashion, and of you.', 'You may copy the line. Everyone does.', 'That gap? I had it tailored.'],
    behind: ['Love the car. Hate the gap.', "That lead doesn't suit you.", "I'll take that place in, at the waist.", 'First is my colour. Hand it over.'],
  },
  rev: {
    ahead: ['Do try to keep the beat.', 'You came in late. Drummers notice.', 'New girl. Old trick. Go faster.', "That rumble? I've already gone by."],
    behind: ["Hear that drumming? That's me.", 'I hit things for a living. Tick, tock.', 'Big fill coming. Mind your mirrors.', 'Four, three, two. You know the rest.'],
  },
  razz: {
    ahead: ["I don't look back. It's beneath me.", 'Behind me? How quaint.', 'Do stay there. It suits you.', 'I had the best place put in my name.'],
    behind: ["You're parked in my place.", "Enjoy it. I've telephoned my father.", 'I never ask twice. Move.', "How much for your place? I'm serious."],
  },
  moxie: {
    ahead: ['No rule says I have to wait for you.', 'I read ahead. I drive ahead.', 'I checked. Being behind is legal.', 'Page one: stay in front.'],
    behind: ["I found a loophole. It's you-shaped.", 'Ahead of me? Check the small print.', "That gap isn't in writing.", 'I know nine legal ways past you.'],
  },
  squall: {
    ahead: ["Sorry! I didn't mean to be in front.", 'I could slow down, if it helps? No?', 'You were very good. Are. Sorry.', 'I feel awful about the points. Really.'],
    behind: ["I'm catching you up. Sorry. Really.", 'After you. For now. Sorry.', 'I might overtake. Is now a bad time?', "Lovely lead. I'll be ever so careful."],
  },
  cortina: {
    ahead: ['One is ahead. One usually is.', 'Do curtsey as you fail to pass.', 'The help drives behind, I believe.', 'One waves with the wrist. So.'],
    behind: ['One is letting you warm the road.', 'Breeding will tell. Eventually.', 'One is never late. One is awaited.', 'Do keep my place dusted.'],
  },
  ruckus: {
    ahead: ['Leading is so obvious. And yet.', 'I am not in your way. I am the way.', 'Behind me? How very sincere.', 'I do not call it a lead. I call it growth.'],
    behind: ['You lead. How conventional.', 'I shall whisper as I pass. Do listen.', 'Your lead was charming.', 'I am against you. It is only principle.'],
  },
  velour: {
    ahead: ['Same lap. Same gap. Same you.', 'You are off the beat. Slightly.', 'I pressed play. You pressed on.', 'Round again. Do try to sync.'],
    behind: ['I never speed up. You slow down.', 'The loop always comes round.', 'Every lap, a little nearer. Listen.', 'You are ahead by one bar. For now.'],
  },
  fugue: {
    ahead: ['You were ahead? I must have missed it.', 'Follow the hum.', 'I left before you noticed.', 'I would wave, but I never touch the air.'],
    behind: ['Do not look round. Nobody is there.', 'I am behind you. Conceptually.', 'That chill on your neck is me.', 'I shall pass. Everything does.'],
  },
  any: {
    ahead: ['Catch me if you can.', 'How do you like my bumper?', 'Send me a postcard from back there.', 'Plenty of room behind me.'],
    behind: ["I'm coming for that spot.", "Don't get comfortable.", 'Look in your mirror. Closer.', 'That lead has my name on it.'],
  },
};
