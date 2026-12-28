# ROUGE RACER — Game Design Document

> *Big hair. Bigger slides.*

A browser arcade racer that mashes up two things that never met but should have:
the powerslide-everything polygon racers of the mid-90s arcade, and the neon,
big-hair, secret-identity pop-star cartoons of the mid-80s.

Everything in this game is **original**: the bands, characters, cars, tracks,
music and art are our own inventions. It is an homage to two genres, not a
recreation of any specific game or show. No names, likenesses, layouts, songs or
assets from existing properties are used.

---

## 1. Pillars

1. **Drift is the verb.** Corners are taken sideways. The handling model is
   forgiving, exaggerated and readable — lift, turn, floor it, slide. A new
   player should hold a drift within their first lap.
2. **Every race is a broadcast.** The race is a TV music special. Two MCs talk
   over it, the HUD is a holographic projection, the start line is a stage.
3. **Glam is power.** Style feeds speed. Drifting fills the **Glam Meter**;
   a full meter triggers **Showtime** — a boost wrapped in a hologram light show.
4. **Instant on.** Loads in a browser tab in seconds. Title → racing in two
   key presses. A lap is about a minute.
5. **Looks like a memory.** Low-poly, low-res, flat-shaded 3D with a saturated
   Saturday-morning palette. It should look how people *remember* 1994, with
   1986's colours.

## 2. The Fiction

It is 198X. Music television and motorsport have merged into the
**Glamour Prix**: a televised league where bands race between gigs, and the
winner of each race takes the headline slot at that night's concert. Record
labels field race teams. Guitar techs are pit crew.

### 2.1 Glim & the Lumigrams (the heroes)

By day **Jess Bright** runs Starbright Records and the **Starbright Garage**, a
workshop-slash-home for wayward teenage gearheads. By night — thanks to a pair
of star-shaped holo-projector hair clips — she is **Glim**, mysterious pink-haired
frontwoman and the Glamour Prix's fastest rookie. Nobody knows they're the same
person. Not even her boyfriend.

| Member | Role | Car | Drives like | Notes |
|---|---|---|---|---|
| **Glim** / Jess Bright | Lead vocals | the **Comet**, a wedge coupé | Balanced | Secret identity. Catchphrase: *"Light it up, Synthia!"* |
| **Kit Bright** | Keytar | the **Minuet**, a tiny hatchback | Light, twitchy, low top speed | Jess's little sister. Writes the songs. Gets carsick, races anyway. |
| **Azure** | Lead guitar | the **Bluenote**, a long grand tourer | Grip, top speed, reluctant to drift | The band's actual mechanic. Blue hair, zero patience. |
| **Shay** | Bass | the **Sashay**, a fastback coupé | Drift specialist | Designs the outfits and the liveries. |
| **Rev Reyes** | Drums | the **Kickdrum**, a muscle car | Heavy, big launch, wide in corners | Newest member. Won her seat in a drum-off *and* a drag race. |

### 2.2 The Misfires (the rivals)

Loud, rich, and incapable of winning clean. Their songs are better than they
have any right to be.

| Member | Role | Car | Drives like | Notes |
|---|---|---|---|---|
| **Razz** (Razzmatazz) | Lead vocals | the **Tantrum**, a low, wide supercar | Top speed, poor handling | Heiress. Has never been told no. Will ram you. |
| **Moxie** | Bass | the **Knuckle**, a slab-sided bruiser | Heavy, hard to shove | Street racer. Reads the rulebook only to find loopholes. |
| **Squall** | Keytar | the **Drizzle**, a sensible saloon | Balanced, forgiving | The nice one. Apologises after bumping you. |
| **Cortina** | Saxophone | the **Duchess**, a faded luxury coupé with fins | Drift, erratic | Claims to be minor British nobility. Is not. |

Managed by **Derek Payola** of Misfire Music, who bribes stewards and employs
**Gearweasel**, a sewer-dwelling gadget engineer responsible for the Misfires'
dirty tricks (oil slicks, signal jammers, "accidental" track detours).

### 2.3 The MCs — Rex & SYNTHIA

The game's hosts, commentators and tutorial voice. They are a double act.

- **Rex Rialto** — Road manager for the Lumigrams and the Glamour Prix's
  earnest colour commentator. Teal pompadour, satin tour jacket, headset.
  Dating Jess. Also sort of dating Glim. Deeply conflicted about this and it
  leaks into the commentary. Emotional, hype, slightly behind the action.
- **SYNTHIA** — A room-sized music
  synthesizer / holographic supercomputer built by Jess's late father, hidden
  behind a wall at Starbright Garage. Serene, precise, faintly amused. She
  projects the HUD, the checkpoint gates, the ghost cars and the Showtime light
  show — every piece of game UI is diegetically *her*. She knows Glim's secret
  and enjoys watching Rex not figure it out.

Rex is not neutral. He cheers for a Lumigram, is professionally pained when the
player is a Misfire having a good race, and cannot hide his delight when that
Misfire finds a wall. SYNTHIA backs nobody, and points out that she can hear him.
He only misses Jess at races Glim is in, which is all of them.

Dynamic: Rex reacts with feeling, SYNTHIA responds with facts and dry
understatement. Rex is the hype; SYNTHIA is the data.

> **Rex:** "She's sideways! She's SIDEWAYS! Is she supposed to be sideways?!"
> **SYNTHIA:** "Slip angle thirty-one degrees. This is optimal, Rex."

### 2.4 The Zingers (the third band)

Smug European art-rockers, who turn up for the second leg of the tour as if it had been waiting for them. They have pledged their
full support to the Lumigrams and to the Misfires, in writing, with the same bunch of flowers. They are on whichever side is
interesting, which is never the one that is winning. Their one song so far is *Both Sides of It*: a dead straight beat, some chords that should not
work, and a loop that is one step too short for the bar.

| Member | Role | Car | Drives like | Notes |
|---|---|---|---|---|
| **Ruckus** (he/him) | Lead whispers | the **Manifesto**, a shooting brake like a hearse with loudspeakers | Top speed and drift, for ever getting going | Has never raised his voice. Against whoever leads, regardless of band: he blocks them and leans on them, and leaves everybody else alone. When it is him, he calls it growth |
| **Velour** (she/her) | Drum machine | the **Metronome**, a pickup with the machine in the back | Launch and drift, no top speed | Presses the button once a night. Every lap is the same as the one before, because that is what a loop is |
| **Fugue** (they/them) | Theremin | the **Séance**, a teardrop with its back wheels covered up | Corners, gripping or sliding; no engine to speak of | Has never touched anything: not the instrument, not the wheel, not another car. Nobody sees them arrive |

Their colour is orange, with cream; their mark is a disc in two halves that have slipped. Their cars are one colour seen from the left and another from the right.

Rex cannot decide whether he likes them, and changes his mind from one line to the next. SYNTHIA finds their choice of chords statistically improbable.

### 2.5 The story of a tour

Told in what Rex and SYNTHIA say to each other backstage before every stop (§5.3), in two or three exchanges, and by whoever is the one to beat. It
is light, and nothing in it changes a race. Three threads run through it:

- **The cheating gets out of hand.** Cones that fall off by accident, fruit baskets for the stewards, crates from Gearweasel that hum. By the
  second leg the stewards wear Misfire jackets, and by the last there is a new sign on their office. On the last night Derek Payola is among them, in the hat.
- **The Zingers arrive** at the start of the second leg, on both sides, and help each against the other. There are postcards before that.
- **Rex works out who Glim is. Nearly.** He keeps a list. The longer it gets the surer he is, of something else: that they should meet, that
  they went to the same school, that they are cousins.

Whose side the player is on decides which side of it they see:

| Player | What it is about |
|---|---|
| A **Lumigram** | Rex against the stewards, with evidence nobody wants to look at |
| A **Misfire** | The bill. The gadgets are charged to the band, Gearweasel is not being paid, and Derek has bet on everybody else. Rex starts to feel for them, and hates it |
| A **Zinger** | Both bands find out, one favour at a time, what it is like to have friends like that |

It ends in one of four ways for each band: won, on the podium, somewhere below, or cut short. Whoever tops the table has a word to say, the player or not.

**How it is written** (`mc/story/`, a file per leg):

- By the player's band. What the rival says goes by driver, or by their band for one without lines of their own. For anybody else there is
  something that holds for everyone, so a new driver never leaves a gap.
- A line can depend on whether a band is in the cast at all. Without the Zingers nobody mentions them.
- A line may name what there is to see at the venue it is said before, and at none of the others.
- No pronouns for those the tables above give none for: Azure, Shay, Moxie, Squall, Derek Payola and Gearweasel.

## 3. Core Gameplay

### 3.1 Race format

- Arcade checkpoint racing. You start with a countdown clock; each checkpoint
  adds time. Clock hits zero → *"That's a wrap!"* (game over). Finish the
  final lap → results.
- Default race: about three minutes, which is 3 laps at Neon Boardwalk; rolling stage-lights start (3‑2‑1‑SHOWTIME).
- **Any of the twelve can be the player**, Misfires included, the Zingers once a tour has been finished (§3.8). The pick is made on
  the select screen before the race, survives a retry and is remembered on the
  next visit. Whoever is not picked races as a rival, Glim included.
- **The field** is nine cars: the player and eight others, however many there are in the cast. In Free Race that is the Lumigrams and the
  Misfires. A Zinger as the player brings the other two, and meets three of each; on tour, the stop says who is there (§3.5). They line up in staggered pairs
  behind the start line in a fixed order, less the player, who starts last.
- **The clock is the player's alone.** Rivals have none: they race the full
  distance and are ranked by finish time, then by progress. It is set so that a
  first-timer who keeps hitting walls usually sees the flag with a few seconds
  left; for a good player the race is against the field.
- **Nobody runs away, and nobody is seen waiting.** Each rival has a place on the
  road they like to be, ahead of the player or behind. Ahead of it they take up
  to 17% off their pace, behind it they add up to 10%, and it wanders from lap to
  lap so that no two finishes are alike. On a straight that only ever
  stops a rival gaining speed; it never slows them. Against a player in a manual they all mean to be 20 m further up
  the road, which gives back part of what a manual is worth.
- **A different road suits different cars.** At every track but Neon Boardwalk, where the cars were balanced, the rivals mean
  to be further up the road of a player whose car suits the place, and further back of one whose car does not
  (`TrackDef.rivals`). It takes most of the difference away, not all of it: each car has venues it is good at. The numbers are
  measured with the bots, by `pnpm balance`.
- **Rivals catch up by sliding.** One who is well short of their place slides every corner a player would, for the Glam and the
  kick, at venues so fast that corner speed alone would never bring them back: Backlot Boulevard, Laser Peak and the long way
  round the Galleria.
- What that should come to, in the Comet: a good player reaches the podium nearly every time
  and wins about half; one who never drifts finishes 4th to 6th; a first-timer
  passes somebody. In any of the cars, at any venue, a good player wins between about 30% and 50% of the time.
- The race ends when the player takes the flag or runs out of time, and their
  place is part of the result. On a time-up they are classified by progress.
- Rivals who have finished lift off and roll round slowly; the rest race on
  behind the results screen.
- **Three ways to play**: Free Race is one race, anywhere, as anybody. Time Attack (§3.7) is the same against nobody but a ghost. The tour (§3.5) strings races into a career.
- The simulation still supports a solo race, which is what `pnpm playtest`
  measures handling and clock balance with.

### 3.2 Handling

Arcade, not sim. The gearbox is automatic unless the player asks for a manual.

- **Grip driving**: responsive steering that tightens with speed; mild
  understeer near top speed so drifting is the *better* way round a corner.
- **Drift**: at speed, **lift off the throttle (or tap brake), steer, then get
  back on the throttle** → rear steps out. During a drift the car rotates
  faster than it changes direction, loses very little speed, and can be
  steered and counter-steered. Straightening the wheel or running out of angle
  ends it; the nose snaps back to the direction of travel with a small exit kick.
- **Walls**: scrub speed and bounce you back; no spin-outs, no damage. The
  punishment is lost time, never lost control.
- **Other cars**: contact pushes cars apart and trades some speed, heavier cars
  giving way less. Each car is as long and as wide to hit as it is drawn. Contact never turns a car or ends a drift by
  itself, and no car can hold another against a wall. The game knows who ran into whom, and so do the MCs.
- **Off-line penalty**: none in MLP (track is walled).

**Manual transmission.** An option on the select screen, off by default and remembered. Rivals are always automatic.

- Each gear pulls strongly over a band of speeds, bogs below it and runs out of breath above it. In the right gear
  the car pulls harder than an automatic and tops out slightly higher, which is worth about 1% of a race. Being slow to
  change down costs a little of that, never the race. An automatic is
  the car as the rest of this document describes it.
- The HUD shows the gear between the two shift controls, and the one to press lights up. Following it is good enough.
- **A change down is a second way into a drift**: it does the job of the lift. Steer, keep the throttle down, drop a gear.
- A missed shift costs time, never control. Somebody who never changes out of first still sees the flag before the
  clock runs out.
- Each car has its own gears: the Kickdrum and the Duchess four long ones, the Minuet and the Tantrum six, the rest five.

**Twelve cars.** Each is the Comet with some numbers moved (`car/specs.ts`), and
rated 1 to 5 for speed, acceleration, handling and drift on the select screen.
The ratings are worked out from those same numbers. The Comet has a 3 for
everything and is the one to start with; every other car is worse than that at
something. The Zingers' three have what no other car does: drift together with speed, with acceleration, or with handling.
The records of each venue and variant are shared by all twelve and by both gearboxes, and say
who set them, with an (M) if it was in a manual and an (H) if there was help with the driving (§3.4). A record with help does not hide
the best without: that is kept as well, shown below it on the venue screen, and beating it is worth a callout of its own.

**Liveries.** Stage outfits for the cars: four each, the house livery and three to earn.

- The **tour** livery is for finishing a race as that driver, the **encore** one for winning as them. A first win gives
  both. Running out of time gives nothing.
- The **gold record** is for winning a tour as them. All twelve are in the same old gold and black vinyl, with a touch of the driver's own colour.
- They are named and coloured in the driver's taste. A livery has a body colour, a second and a third; the bands wear
  them in different places, so a Misfire still looks like one.
- Rivals always wear the house livery, and no livery makes the player harder to tell from a rival than two rivals are
  from each other.
- A locked one can be tried on on the select screen, which says what it takes. It cannot be raced in: the race is in the
  last one chosen that is theirs. That is remembered for each driver.

| Car | House | Tour | Encore | Gold record |
|---|---|---|---|---|
| Comet | Showstopper | After Hours: midnight violet, pink, cyan | Hologram: holo-blue, pink, violet | Gold Standard |
| Minuet | Lemon Fizz | Travel Sick: queasy green, white, violet | Hit Single: lilac, yellow, hot pink | Golden Syrup |
| Bluenote | True Blue | Bare Metal: unpainted, workshop orange, charcoal | Twelve Bar: deep blue, gold bars, cyan | Fourteen Carat |
| Sashay | Ultraviolet | Swatch Book: teal, coral, yellow | Last Look: plum, mint, gold | Gold Lamé |
| Kickdrum | Backbeat | Drum-Off: berry, cream, brass | Quarter Mile: green, yellow, white | Brass Section |
| Tantrum | Front Row | Old Money: bottle green, old gold, claret | New Money: black, gold, hot pink | Gilt Trip |
| Knuckle | Blackout | Unmarked: petrol, white roof, red bars | Loophole: acid green, black, pink | Fool's Gold |
| Drizzle | Light Drizzle | Silver Lining: storm grey, silver, mint | Sunny Spell: sky, sunshine, orange | Pot of Gold |
| Duchess | Faded Ermine | High Tea: tea-rose, jade, cream | Crown Jewels: purple, gold, emerald | Family Silver |
| Manifesto | Untitled: plain black, orange, cream | Untitled No. 2: oxblood, cream, orange | Negative Space: concrete, ink, orange | Irony, in Gold |
| Metronome | Dry Clean Only: tobacco, cream, orange | Do Not Touch: dusty blue, cream, tobacco | Crushed: burgundy, amber, cream | Solid Gold Loop |
| Séance | Pale Interest: ectoplasm, violet, ink | Long Exposure: midnight, pale mint, cream | Northern Light: teal, cream, orange | Hollow Gold |

### 3.3 Glam Meter & Showtime

- Drifting fills the Glam Meter (faster at higher slip angle and speed).
  Wall hits drain a chunk, until it is full: a full meter is banked.
- Full meter → press **Showtime**: ~3 s of boosted top speed and acceleration,
  SYNTHIA floods the track with holographic stars, music lifts into its chorus
  layer, Rex loses his mind.
- This is the core loop: **drift → glam → showtime → faster into the next drift**.

### 3.4 Controls

How they start out. Every key and button can be moved (Options, Controls), and every prompt shows what its action is on now, for the device touched last. Keys go by where they are, and are
called what is printed on them where the browser tells (Chrome and its relatives); elsewhere as on an American keyboard.

| Action | Keyboard | Gamepad |
|---|---|---|
| Steer, choose from the title, a driver or a venue | ← → / A D | Left stick / D-pad |
| Throttle | ↑ / W | RT / A |
| Brake / reverse | ↓ / S | LT / X |
| Showtime | Space | B |
| Change up / down (manual) | E / Q | RB / LB |
| Pause | Esc / P | Start |
| Confirm (menus) | Enter / Space | A |
| Back (menus) | Backspace | View |
| Livery (driver select), variant (venue screen) | ↑ ↓ / W S | Left stick / D-pad |
| Retry (results, pause), give up (tour hub, twice) | R | Y |
| Next venue (results), difficulty (driver select, for a tour), skip the story, or how much of it there is (tour) | N | X |
| Automatic / manual (driver select), dirty tricks (venue screen) | T | Y |
| Dirty trick, or the answer to one (in a race that has them) | F | Y |
| Options (title, pause) | O | On the menu |
| Next camera (race) | C | Right stick, pressed |
| Sound on/off | M | On the pause menu |
| Lane, drift (Music Video) | ← → / A D | Left stick / D-pad |
| Timing, skip (paused Music Video) | ← →, N | Left stick / D-pad, X |

- **Moving one** takes the next key or button pressed. If it is taken by something that can be done in the same place, the two change places, so that no two ever
  clash; if that would leave the other with nothing, it is refused. A race, the screens before it and those after it are places of their own, which is
  how A can be the throttle and Confirm. Escape, Tab and the function keys cannot be given away.
- **Menus.** On the title and the pause screen a highlight goes along the menu, and Confirm does what it is on. Everything on every screen is a real button, reachable
  with Tab. While one of them has the focus, Enter and Space are its own.

**Touch.** The controls come up when the screen is touched and go at the first key or pad button.

- **Buttons:** left and right under one thumb, gas and brake under the other, with Showtime, the trick and the gears above them when they are of use. Steering is as quick as with keys.
- **Drag:** a thumb anywhere on the left half is a wheel, with straight ahead where it came down and full lock 64 pixels from there. The gas looks after itself; the brake is where it was.
- **Tilt:** the phone is the wheel, with full lock at 24 degrees. Dragging still works, and comes first.
- A finger belongs to where it came down. It can slide from the gas to the brake or from left to right, but a thumb that steers never presses a pedal, however far it goes.
- The pads are at least 64 pixels a side at 360 wide, clear of the rounded corners and of the HUD, which moves up; Rex and SYNTHIA talk at the top, one at a time. In a Music Video there are two large
  pads for changing lanes, whatever the layout.
- Upright works. The first race says once that there is more to see sideways.

**Help with driving**, for any device, off until asked for:

- **Steering help** takes part of the wheel: light, or strong. With nobody holding it, it follows the road, all the way in strong; when the player steers for a wall it leans against that, by up to 35% or 75%; and in a slide it steers
  for the angle the bend needs. It never starts a drift, and in the middle half of the road the line is the player's.
- **Automatic gas** is down whenever the brake is not. With strong steering help it eases off for corners the tyres will not take.
- Both change the input and nothing else (`core/assist.ts`): the car, the rivals and the clock know nothing of them. With both, somebody who only steers, and badly, sees the flag everywhere, and so does somebody
  who does nothing at all. A good driver gains one to three seconds a race from either, and three to seven at the Galleria, by not touching walls. A time from a race with any of it, on any step, is marked with an (H), and the best without is kept apart (§3.2).

### 3.5 The Glamour Prix tour

A career in twelve races, about forty minutes of driving, with one driver from start to finish.

- **Three legs of four stops**, every venue once in each: *The Opening Night* has the standard layouts, *The Difficult Second Leg* reverse
  and night, *The Farewell Leg* the extended ones. Between two legs there is a Music Video (§4.3).
- **Who races.** The Lumigrams and the Misfires in the first leg. The Zingers arrive at the start of the second, all three of them and to their own
  song, and from there on there are twelve for nine places: the tour says who sits out each stop, everybody two or three times in the last eight, but for
  Glim and Razz, who are who the title is mostly between, and the player. Who sits out scores nothing.
- **Points** by finishing position: 12, 9, 7, 5, 4, 3, 2, 1, 0, and one more for the fastest lap. There are standings for the drivers,
  and for the bands, whose points are their members' together. On equal points, whoever has more of the better places is ahead. The tour
  is won on driver points.
- **Encores.** Running out of time scores nothing. It can be taken back by driving the stop again, for one of three encores that have to last the
  whole tour, or be left at that. Running out of time with none left ends the tour.
- **A race counts from its first checkpoint.** Until then it can be started over, or left, for nothing. From there on both take an encore: restarting
  from the pause screen, and going on with a tour that was left in the middle of a race, by way of the title or by closing the page. The
  pause screen says so. With none left, coming back is free, so that a browser that crashes never ends a tour.
- **The rival** is whoever is nearest the player on points, of those at the next stop. They are named in the hub, and against the player alone they leave
  less room and move over to block (`AiProfile.grudge`).
- **It gets harder** from leg to leg, and there are three difficulties: Opening Act, Headliner and Legend. Both work by adding to what the rivals
  are like already: how fast they corner, how pushy they are, and how far up the road they mean to be (`ai/tuning.ts`), on top of
  what the track and the car call for. The numbers are in `race/glamour-prix.ts`.
- **The clock is kinder to a beginner.** On Opening Act there are two seconds more at the start and at every checkpoint, and in the Sashay, the Duchess and the Manifesto, which
  take the longest to learn, there is one more at any difficulty. That is only on tour, and makes no difference to anybody who knows the way.
- What that should come to: a good player on Headliner is always in the top three and wins about half their tours; a first-timer gets to the end, in the middle
  of the table. On Legend the good player wins about one in five. On Opening Act a first-timer is on the podium more often than not, and a good player wins. `pnpm playtest tour` measures it.
- **Saved after every race.** There is one tour under way at a time. It can be left at any point and gone on with from the title, at the stop it had
  got to; a race left in the middle starts again, for an encore. Finished tours are remembered: who, how hard, and which place.
- It leaves Free Race alone: the driver, venue and marks there are as they were. Lap records and liveries count in both.

### 3.6 Dirty tricks

The Misfires cheat. On every stop of the tour, a little more of it in each leg, and in Free Race if asked for on the venue screen, where it is off by default.

- **Always announced.** At least 1.2 seconds pass between the first sign of a trick, which can be seen, heard and is called by the MCs, and
  the moment it can touch anybody.
- **Always avoidable.** What moves about never comes near the edge of the road, and has to be on somebody for most of a second before it takes hold.
  Getting out of the way of one that was meant for them is worth 15% of a Glam Meter to anybody.
- **Half a second to a second**, for a good driver who is caught, and a second and a half for one who ends up in a wall on top of it. Never the race: a good
  player beats the best rival, or is beaten, by about a second, so one that cost three or four would decide every race it was in.
  `pnpm playtest tricks` measures it. Whoever did it is immune.
- **Rivals steer round them too**, if they see them in time: nearly always, for a steady driver, and about every other time for an erratic one (`AiProfile.erratic`).
- They are aimed at whoever is in the right place, the player or not. A race has at most three of them in the first leg, five in the second and
  eight in the third.
- The same race with the same seed has the same tricks.
- The gadgets are the work of **Gearweasel**. Every Misfire has one of their own, and uses it when somebody is in the right place for it.

| Trick | Who | What |
|---|---|---|
| **Cone spill** | Any Misfire | A stack of traffic cones rattles loose on the boot, and falls off in front of the car behind. Costs half the speed of anybody who drives through it |
| **Spotlight** | Razz | A searchlight comes in from the side and finds the car ahead of her. In it the screen blooms, the steering is vague and the car slows. It follows, but slowly: drive out of it |
| **Slick** | Squall | A pink puddle on the road where the Drizzle has just been, with a card on it that says sorry. Or a bottle of it is thrown over one of the first three, if they are not too far ahead, to land a good second in front of them. Starts a slide nobody asked for, and takes nearly half the speed. Somebody who is sliding already goes straight through |
| **Loophole** | Moxie, from the second leg | A length of barrier sinks into the ground, and there is a lane that is shorter than the road. It shuts three seconds later: follow her, or be left behind |
| **Feedback** | Cortina, from the second leg | A jammer in the back of her car. In the beam behind her the car hiccups and the Glam drains, and SYNTHIA's map, places and gaps turn to noise until it stops. Pull out from behind her |
| **Steward's inquiry** | Derek Payola, in the last race of a tour, once | The player is in the lead and not a Misfire: the next checkpoint is worth five seconds less. Four seconds of sliding on the way there, all told, talk the steward out of it bit by bit, and Showtime does at once. A hologram does not. The HUD shows what is left of the fine |

**The player has a gadget too**, in any race with tricks. A Misfire has their own on a button, with the same warning as anybody else's. A Lumigram has
**SYNTHIA's Encore**: two holograms of their car, which whatever is aimed at them goes for instead. It earns no Glam, so
dodging is still the better answer. The button lights when there is somebody to use it on, or something to get out of, and takes 22 seconds to charge for a trick and 50 for
an answer. Rival Lumigrams think of theirs now and then.

A **Zinger** has **the Bouquet**, from the second leg for the rivals and always for the player: not a gadget, a gesture. Two identical bunches of flowers, one for each side. Whatever was aimed at them takes the
first, as with the Encore, and whoever did it finds the other on their windscreen, which costs them an eighth of their speed.

**Reduced flashing** (§5.4) softens them. The searchlight is then a slow, soft glow, the noise on the
HUD stands still and the warning sign does not blink.

### 3.7 Time Attack, ghosts and replays

- **Time Attack** is a race against the clock and one **ghost**: no rivals, no tricks, the same grid slot as in a full field. It has
  records of its own: a road with nobody on it is worth seconds, so times from it do not count in Free Race, or the other way round. The ghost is a hologram that SYNTHIA projects of a race that has been driven before. It cannot be touched, and the nearer it is the less there is of it to see.
  The time to it comes up at every checkpoint and stays under its name; a ring on the map is where it is.
- **Who there is to race against**, at each venue and variant:
  - the **staff**, by one of the nine open drivers whose car is in the middle there. There are three of them. The **rookie** is for somebody new: tidy, in no hurry, and slower than three in four races of a first-timer in any car, so there is
    somebody to catch and a clean line to learn. The **staff** proper are a little slower than a good player nearly always is. Beat those, and the **ace** comes out, a little quicker than a good player hardly ever is;
  - **my best** race with this driver in Time Attack, with help apart from without, and **my best lap**, which starts over every time the line is crossed; and the same two from Free Race, as such;
  - up to three that others have **sent**. `COPY CODE` turns any ghost into some four thousand letters, and `TAKE IN` makes a ghost of such a code, on another machine, after driving it round to see that it does what it says.
- To begin with it is the rookie, then the staff, and once they are beaten the player's own best. A race that beats both at once counts for both, and anybody can go straight for the staff.
- **A replay** of any race that has just ended is on its results: the same race driven again (§6), as television would have it, with a spot by the road wherever enough can be seen from there and
  otherwise a camera that goes along. The camera key has it from behind instead. Nothing comes of it, and the MCs have said it all before.
- `RESET RECORDS` forgets the player's ghosts too, but not those that were sent, nor who has been beaten.

### 3.8 Unlocks

What has to be earned is one table, `race/unlocks.ts`: a livery by its own driver, a driver by anybody. What is not in it is there from the start. A driver who
is still locked is a silhouette on the select screen. The Zingers take finishing a tour, in any place and as anybody. The other nine are open, and so is every variant of every venue.

## 4. Content

### 4.1 MLP content

- **Cars**: those in §2, each with a body of its own (`render/cars/`), told
  apart by outline before colour: the Comet's wedge and high wing, the Minuet's
  short tall box, the Bluenote's bonnet and drawn-in tail, the Sashay's single
  curve and ducktail, the Kickdrum's shoulders and blower, the Tantrum's low flat
  tail, the Knuckle's slab and chimneys, the Drizzle's keytar case on the roof,
  the Duchess's fins, the Manifesto's roof to the very end, the Metronome's cab and bed, the Séance's drawn-out tail.
- **Track: Neon Boardwalk** — a ~3 km seaside city circuit at permanent
  sunset. Start/finish straight passes under a concert stage arch; fast
  beachfront sweepers; a tunnel through the pier arcade; a tight uphill
  hairpin past the Starbright Records billboard; a downhill chicane back to
  the stage. Target lap ≈ 60–70 s.
- **MCs** (how much of it, §5.2): Rex & SYNTHIA captions for race start, checkpoints, laps, drifts,
  wall hits, Showtime, low time, finish, game over.
- **Music**: one original procedural synth-pop loop with a chorus layer.

### 4.2 Venues and variants

The Glamour Prix goes to four venues (§3.5 has the tour itself). Each is a circuit with a look, a song and an introduction from Rex and SYNTHIA of its own.

| Stop | What it is |
|---|---|
| **Neon Boardwalk** | The seaside city of §4.1, at permanent sunset. Extended goes round the relay station, a field of big dishes under the transmitter on the hill |
| **Galleria Loop** | A shopping mall and its car park, at midday. Short, tight and technical: four laps, or three of the extended route, which goes round the crazy golf |
| **Laser Peak** | A mountain ski resort on a clear night, with a laser show from the summit. Long and flowing, with real elevation: two laps. Extended goes through the snow bowl |
| **Backlot Boulevard** | A television studio lot at dawn. Fast, with quick changes of scene: the road goes through four indoor sets. Extended goes round the water tank |

All four are in the game, and each comes in the same four variants:

- **Standard**: the layout as designed.
- **Reverse**: the same road from the same start line, driven the other way. Landmarks stay where they are and signs face the traffic.
- **Night**: the standard layout after dark, with a moon, lit windows and headlights. The song drops a tone and its cymbals step back.
- **Extended**: a longer route, which shares most of the lap with the standard one.

The number of laps differs so that a race is always about three minutes, three and a half at the longest. Reverse and night may have a clock and checkpoints of their own. The
clock leaves a first-timer about as much at every stop of the tour, and the least at the last.

### 4.3 Music Videos

The bonus stages, one after each of the first two legs. SYNTHIA dissolves the venue into a hologram of her own and the player **drives to the
beat**: no rivals, no clock, nothing to lose, about 75 seconds. She is in her element; Rex is not sure the floor is real.

| Stage | Song | Where |
|---|---|---|
| **Soft Focus** | A minor, 128 bpm | A pink evening full of giant keytars. Three lanes |
| **Rewind Me** | C minor, 140 bpm | After midnight, among cassettes with their reels going round. Five lanes |

- **The road** is a ribbon in the air over a chequered ocean, made from the song (`bonus/chart.ts`, `bonus/ribbon.ts`): a beat is 20 m, gates are on
  the beats that stand out, their lanes follow the tune up and down, and the road climbs towards the big chorus and falls away at it. The same song and
  seed always make the same stage, so it can be learned. A gate is never further over than there is time to get to.
- **Driving** is steering only. The car goes at the speed of the song and sticks to a lane: a tap is one lane over, holding goes on to the next. In a long bend,
  holding the wheel into it is a drift, and a held note.
- **Scoring.** Being in the lane within 0.06 s of the beat is Perfect, within 0.15 s Good (worth 0.6 of it), otherwise a Miss. A bend goes by how much of
  it was held. Each hit builds the band, from drums alone to bass, beat, pads, arpeggio and tune; each miss takes a layer away. Sixteen in a row set off
  Showtime by themselves.
- **The grade** is by accuracy: S from 97%, which allows for about two slips in a song, A from 80%, B from 55%, and C for turning up. On tour they are worth 3, 2, 1 and 0 points, and an S gives an
  encore back, if it is a first take: once there has been a gate, starting over or leaving and coming back is another take. It is saved before it is shown.
- **Paused**, a stage can be started over or, on tour, skipped for nothing. The best grade of each is remembered, and one that has been seen to its
  end can be played again from the title, for the grade alone.
- **In time.** The stage follows the clock of the sound card, allowing for how long the browser says sound takes to come out. Whoever hears it later than that
  can say so on the pause screen or in the options (Timing, 10 ms at a time). With the sound off it keeps its own time, and there is a metronome to look at: a line across
  the road on every beat, four lights at the foot of the screen, and a ring that runs out over the sea.
- **Reduced flashing** (§5.4) takes out the bursts of light and most of the pulse.

### 4.4 Full-game content

All of it is in:

- 12 cars (one per band member), 4 circuits × variants (reverse, night,
  extended), Tour mode, rival AI with personalities and dirty tricks,
  unlockable liveries, a soundtrack of original tracks per band.

## 5. Presentation

### 5.1 Visual style

- Real-time 3D, low-poly, flat/vertex colours, minimal textures.
- Rendered at a low internal resolution (~480×270) and upscaled with
  nearest-neighbour for chunky pixels. The sky and the smoke are dithered.
- Palette: hot pink, electric cyan, violet, sunshine yellow, on deep
  indigo/sunset-orange skies. Star sparkles and laser grids everywhere.
- UI: chunky italic cartoon-logo lettering, hard drop shadows, star bursts.
  HUD elements shimmer slightly — they are holograms.
- MC captions appear as portrait cards: Rex bottom-left, SYNTHIA bottom-right
  (hers has scanlines).

### 5.2 Audio

- All audio is synthesized at runtime with WebAudio — no sample downloads.
- Engine: pitch follows speed, through the gears the player picks in a manual. Tyres squeal in drifts.
- Music: step-sequenced synth-pop (bass, arp, pads, gated drums), a song for each venue, and one for the Zingers. Showtime
  unmutes the chorus layer. Fanfares and cues are played in the key of the song. Under a roof the music is muffled.
- **The MCs talk** (`audio/voices/`), and the captions remain what counts. Nothing is recorded.
  - Both say what is written, through a table of about forty sounds, a list of words that are not said as they are spelt, and some rules for the rest. A voice of saws, or noise, goes through three
    resonances; a p, a t or a k is a moment of silence and a pop.
  - **SYNTHIA** is a chord, each syllable on a note of the scale of the song that is playing, home at the end of a sentence.
  - **Rex** is lower and rougher, and excitable: up at the end of a question, down off the top of a cheer, high and loud in capitals.
  - They take their time: at most 12 letters a second for her and 13 for him, and no vowel under 110 ms. **A caption that is read out stays until it has been said**, if that is longer than it takes to read, and nobody
    is ever hurried by more than a tenth. If the race has news meanwhile, the reply in an exchange is left out, and what is old news by the time there is room for it is not said at all. At the lights they stop after the last
    sentence that fits before GO. With the voices off, or nobody to hear them, captions are timed for reading only.
  - Whoever cuts in cuts off, and when a scene or a menu takes the whole screen they fall silent. The music steps back by half for them. They have a volume and a switch in the options, and in a browser that has not got what it takes they are only read.
- **How much they talk** in a race is an option, Commentary, for what is heard and what is read alike. What is not about the race under way, such as the menus, the hub and the scenes backstage, is the same in all three.
  - **Highlights**, as it is at first. Somebody is talking for about a third of a race. After a remark there are at least 6.5 seconds of silence, and more after a long one. Checkpoints, laps, records, the last lap, low time and what came of a
    trick only wait for the first 2 of those, and a warning of a trick for nothing. Places won and lost, walls, bumps and the player's own tricks wait for all of it, and are still called then. Drifts, the meter, Showtime and rivals coming home behind the winner get a word only if there has been
    none for 12 seconds. Most remarks are one line; now and then one has a reply. The same kind of call does not come again for a while: 16 seconds for places, which are put together, and 90 for walls and bumps.
    The countdown, the finish and all that follows it, and the Music Videos are as in Full. The numbers are in `mc/highlights.ts`, and `node scripts/commentary.mjs` measures what comes of them.
  - **Full** has them talk for about two thirds of a race.
  - **Off** is silence, without captions, from the countdown until the player leaves the results, and in the Music Videos. The HUD has the lights, the clock and the place anyway.

### 5.3 Screens

Free Race and Time Attack: `Title → Select → Venue → (countdown) Race → Results → Select`, with `Results → Replay → Results` on the side, and back to the title from
either end. On tour: `Title → Select → (backstage) Hub → (countdown) Race → Results → (backstage) Hub`, a bonus stage before the hub between two legs, and the
closing screen in its place at the end. A Music Video already seen: `Title → Music Video → Title`. Back on the venue screen goes to the drivers. Retry goes straight to the countdown with the same driver and venue, and
Next venue to the venue screen with the next of them picked.

- **Title**: logo, a menu, the records at the last venue picked, how many of the venues have been played
  and won, controls hint. The menu is Free Race, Time Attack and Go on tour; with a tour under way it starts with Continue tour. Once a tour has been
  finished there is Tour history: the best place of every driver at each difficulty. Once a Music Video has been seen there is Videos, which lists them with their best grades. Options come last.
- **Select**: "Tonight's line-up", a TV card for the three bands. All twelve as
  portraits along the top, Lumigrams v Misfires v Zingers; the highlighted driver's
  portrait, name, instrument and a line in their own words on the left; their
  car's name, four ratings, automatic or manual and livery on the right. In the middle,
  their car on a turntable out at sea in front of the sunset. For a tour there is the difficulty to choose as well.
- **Backstage**: what is said before a stop (§2.5), over the hub the first time it is reached. Rex, SYNTHIA and the rival as large portrait cards, one exchange
  at a time. Confirm goes on to the next and Next skips the lot. The MCs at the bottom of the screen wait until it is over. It is not told again after a return from the title,
  and what has been told on one tour is not told on the next. Next, in the hub, changes that: only what is new, all of it every time, or no story at all.
- **Tour hub**: a tour poster with a map. The venues are pins with all their dates, each with how it went; the drives of this leg are drawn between them, solid once
  they are done, with the van on its way to the next. Below, the dates by leg with the bonus stage slots between them. Next to the map the standings, with how many places each
  driver moved in the last race, and the bands. Then the next stop, the encores left, and the one to beat: their portrait, and a taunt that depends on which of the two is ahead, another one every time.
- **Closing screen**, in three pages: the ending, with a headline and a tale for the player's band, a word from the champion, and the gold record or
  whatever else it has unlocked; the final tables; and the credits, which roll to the song of the last venue with its chorus open.
- **Venue**: a tour poster, "The Glamour Prix". The venues along the top, each with a mark per variant: a
  chequered flag for a race finished there and a star for one won. Below them the bill for the venue picked: a map with
  the start line and an arrow for the direction, a line about it, its length and laps, the records with the faces of who
  holds them, and a ticket for each variant, "not on sale" if the venue does not have it. The map and the records follow
  the variant. The camera flies round the venue behind it and the MCs introduce it.
  While a venue's scenery is still on its way the prompt says so, and the race waits for it.
  In Time Attack there is the ghost to choose instead of the tricks: a list over the poster, with a box to copy a code from and paste one into.
  The last pick is remembered. Confirming cuts to
  a title card for the driver, which is swept away as the countdown starts: the 3 waits for it.
- **Race HUD**: place, running order with the gaps to the cars ahead and behind,
  countdown clock, speed, gear and shift light (manual only), the player's gadget and a line about any trick aimed at them (with tricks only), lap n/N,
  current/best lap time, map, Glam Meter, MC caption cards. The lettering's
  shadows take the driver's colour, and their portrait is next to their place.
  Small windows show only the cars ahead and behind.
- **Music Video**: the song and how far it has got, the combo and how far off Showtime is, the band as it builds up, the verdict on each gate, and the
  metronome. At the end the grade, with the counts behind it and what it was worth.
- **Pause**: the running order with gaps to the leader, and the options. In a Music Video its timing, instead of the order.
- **Options**: over the title or the pause screen, in six pages: Sound, Picture, Reading, Driving, Controls and Game. Up and down go from row to row, left and right change one, Next turns the page. A line says what each is for,
  and next to those that change the picture is a corner of a race, made of the real parts, that shows it at once; the camera, the cars and the lights behind are the game itself. The Game page
  also has **How to play**, a page of it with the keys as they are now, and the **Credits**, which name nobody the player has not met.
- **The first race.** Until somebody has finished one, on tour or off it, there is one line at a time under the clock: which key goes, how to drift until they have, what that fills, what a gate is good for, and the key for Showtime
  once the meter is full. A trick comes first. After that the game never brings it up again.
- **Results**: on tour, what the stop was worth and where that puts the player, and an encore if there is one to be had. Confirm turns to a second page, where the standings
  from before the race count up and change places until they are those of now, and ← → turns back. The venue and variant, the driver's portrait and a headline for the outcome (the Misfires
  do not win, they steal the show; the Zingers find winning obvious), the classification as it stood when the
  player's race ended, total time, laps, the lap and race records with who holds
  them, new-record callout, retry / next venue / drivers / replay / title. After Time Attack there is no classification, and the headline is about the ghost. Any livery the race earned is stamped on below, with a fanfare of
  its own once the one for the result is over, and the MCs get to it after the result.

### 5.4 Accessibility

What can be set, and what it does. All of it is in `Options`, takes effect at once and is remembered. On the first visit `prefers-reduced-motion` turns on reduced motion and
reduced flashing, and `prefers-contrast` high contrast, until the player says otherwise.

| Option | What it does |
|---|---|
| Music, effects, Rex & SYNTHIA | A volume each, and mute; the two of them can be told to keep to the captions |
| Commentary | How much Rex and SYNTHIA have to say about a race, heard or read: highlights, full or off (§5.2) |
| Reduced flashing | No burst of light as Showtime starts, and a steady glow at the edges instead of streaks and stars; SYNTHIA's gates fade as they are driven through and the stripe under them is dark; cars do not flicker; tricks are softened (§3.6); nothing on the HUD blinks |
| Reduced motion | No shake or roll, less than a third of the change in the angle of view with speed, no pan across the grid, slow flights over the venues; screens and cards fade instead of sliding, wiping or dissolving |
| Camera | Standard, close or far; for replays television or from behind |
| Detail | How much there is to draw: auto, high, medium or low (§6) |
| Captions | Normal, large (1.3 times) or huge (1.6 times), and how solid the card behind them is. They never hide the car or the road in front of it: where there is no room for two big cards, only the one who is talking has one |
| High contrast | Everything there is to read in a race in white and yellow on black |
| Shapes for colours | A star, a triangle or a diamond for each band on the map and in the running order; stripes and exclamation marks on the clock when it is low; arrows for a place gained or lost and for the shift light; a sign for each kind of warning; hatching on what is locked |
| Steering help, automatic gas, gears, touch layout, controls | §3.4 |

- **Never by sound alone, never by sight alone.** Muted, everything heard has something to see: the lights and numbers of the start, the banner at a checkpoint, the clock when it is low, the title and the instruction of a trick, the meter, the
  metronome of a Music Video. With the eyes elsewhere, the count (three low beeps, then a high one with brass), low time (two very high ones), every trick (a phrase of its own) and a checkpoint (bells) each sound like nothing else.
- **Flashing is measured**, by `node scripts/comfort.mjs --flash`, from what is on the screen, HUD and all, sixty times a second of the game's own time, at every venue by day and by night and in both Music Videos: with it reduced, the picture as a whole never changes in brightness by more than 10 percentage points in a tenth of a second, and no part of it
  flashes more than three times in a second (WCAG 2.3.1) through the start, a Showtime, a checkpoint, a searchlight, low time and a ghost. That is about lights. High-contrast scenery that sweeps past in a hairpin can come to
  four by the same count, at Laser Peak, and there is no option for that.
- **For a screen reader** the menus say what is highlighted, who and what a driver is, what a venue is like, and how a race ended; the classification is a table; what the MCs say is read out as well. The race itself is out of scope.

## 6. Technical Design

- **Stack**: TypeScript, Vite, Three.js, Vitest. No backend. Static deploy.
- **Loop**: fixed 60 Hz simulation step, interpolation-free render each frame.
- **Simulation is pure and renderer-free.** `track/`, `car/`, `race/`, `ai/` and `bonus/`
  must not import Three.js or touch the DOM, so they are unit-testable in
  Node. `render/`, `ui/` and `audio/` only *read* sim state and subscribe to
  game events.
- **Module map** (`src/`):

| Module | Owns |
|---|---|
| `core/` | Loop, input from keys, pads and touch, the options, help with driving, typed event bus, game state machine |
| `track/` | The tour: venues, their layouts and variants; spline sampling, projection queries |
| `car/` | Car specs, car state, arcade physics step, car-to-car contact |
| `ai/` | Rival drivers: read the sim, return the same inputs a player gives |
| `race/` | The cast (`drivers/`), the player's pick and the grid, laps, places, checkpoints, clock, best-time persistence, ghosts (`ghost/`); the tour (`tour.ts`, `glamour-prix.ts`), dirty tricks (`tricks/`) and unlocks |
| `bonus/` | Bonus stages between the legs of a tour: pure simulation, stepped by `Game` in the `bonus` phase. The chart and the road from the song, the driving, the grade, the best grades |
| `render/` | Three.js scene, road and car meshes, camera, effects; `themes/` has the look of each venue, and loads it; `tricks/` has that of each trick |
| `ui/` | DOM overlay: title, HUD, results; the options screen, the touch controls and the texts for a screen reader, each fetched while the title is up |
| `audio/` | WebAudio engine/tyre SFX, music sequencer; `songs/` has the music, `voices/` how the MCs talk |
| `mc/` | Rex & SYNTHIA line bank, event → caption director; `venues/` has the lines about each venue, `tricks/` about each trick, `story/` what is said between the stops of a tour and at its end |

- **Venues are data.** A venue is a `VenueDef`: a standard `TrackDef`, optional rules for its variants, and an optional
  extended layout. `track/variants.ts` turns a variant into an ordinary `TrackDef`, so the sim has no special cases. A track names its
  `theme` and `song`, which are looked up in a registry each, and `night` is a flag for the two of them to read. Its id,
  `venue` or `venue:variant`, is what records are kept under. The renderer builds a `World` per track and disposes of it on
  a change of venue: in steps of a few milliseconds (`render/steps.ts`), so many a frame, with the old venue still up, and sends it to the graphics card piece by piece as well
  (`render/put-up.ts`). So whatever builds scenery is a generator that says `yield` every few milliseconds. If a race starts before it is done, the rest is finished behind the driver's title card. The lines about each driver, and those about the bands and the tour, are files of their own too, fetched while the title is up. Themes are fetched one by one: the one for the venue last picked before the title, the others
  while the title is up. `Game` will not start a race until the theme is there (`GameView.ready`).
- **Communication**: sim emits typed events on the bus (`lap`, `checkpoint`,
  `driftStart`, `wallHit`, `position`, `contact`, …). Car events are about the
  player; rivals only appear in events that carry a racer id. Presentation
  modules subscribe. No presentation module mutates sim state.
- **A tour is data, and so is its state.** `race/tour.ts` has plain functions from one state to the next and everything worked out from it: standings, the rival, what comes
  next. `Game` applies them and saves the result after every race.
- **Options are one object**, `Options`, with a rule for each in `core/options.ts` and a row for each in `ui/option-rows.ts`. Modules read them as fields and hear of a change by `optionsChanged` on the bus; none has a flag of its own. Only
  what the player has changed is saved, with a version; older saves are migrated.
- **Between a hand and a car** there are three steps: `Input` merges keys, pads and touch into a frame, `assist` helps, and `Game.update` takes what comes out, which is then `Racer.input` of the player. The simulation knows nothing of the first two, so that frame,
  once per step, is all it takes to repeat a race. Keys go through as they are; anything else is rounded to 127 steps to full lock and 63 to a pedal (`race/ghost/tidy.ts`), so that it can be written down.
- **A race is a `Heat`** (`core/heat.ts`): the cars, drivers, tricks and rules, from a setup that is plain data. `Game` steps one, a replay another, and a ghost a third, out of sight. The same setup and frames make the same race to the last bit.
- **A ghost is a tape and a trail** (`race/ghost/`): every frame, and where the car was four times a second, packed by an adaptive range coder to between three and five thousand letters a race. It is driven again from the tape and held against the
  trail, and goes by the trail from the first time the two are apart, or from the start if it is of another `SIM_VERSION`. **Raise that when anything changes how a race goes** (`staff.test.ts` fails when it does) and record the staff again with `pnpm ghosts`. The night has the staff of the day: it is the same race.
  `localStorage` has at most 1.5 million letters of them; the one longest out of use goes first, and every other thing that is saved comes before them.
- **No first times in a race.** Shaders are compiled before anything is drawn with them: those of a venue as it is put up, those of the tricks and the ghost as soon as they have arrived, while the title is up (`rehearse` in `render/put-up.ts`). The sound is set up by the first
  key press, as browsers insist, and what of that is slow is spread over the frames after it. After a Music Video SYNTHIA's blocks cover the picture until the venue is there.
- **Installable**: the build draws an icon and writes a web manifest (`scripts/web-app.ts`). There is no picture in the repository, and no service worker: it does not work offline.
- **Persistence**: `localStorage` for best times, those of Time Attack apart, what has been finished and won in Free Race by venue and variant, the tour under way and those finished, which scenes of its story have been told, the last driver and venue, tricks in Free Race, liveries earned and worn, the best grade in each Music Video, the ghosts and which of the staff have been beaten, and the options.
- **The screens of the tour are fetched** with their story while the title is up, like the themes, and so are the Music Videos with their songs (`bonus/play.ts`). They are not part of what has to arrive before the first race;
  if somebody gets to one before it does, Confirm waits for it.
- **Levels of detail** (`render/quality.ts`): high, medium and low have fewer and fewer fans, trees and parked cars, less smoke and fewer stars; low also has a coarser picture (180 lines for 270) and no
  streaks of light. What a race goes by is the same at all of them: road, cars, shadows, lamps, gates and tricks. Scenery that only fills the place out is built into the back of each mesh (`SectorBuilder.extra`), so changing level
  builds nothing and costs nothing. `auto`, the default, starts at high and goes down a level when the average frame has taken over 21 ms for four and a half seconds. It never comes back up, but for one case: if not even
  low is faster, it is not the drawing that is slow, and high is back for good.
  High, medium and low side by side: [screens/detail.png](screens/detail.png).
- **Living with the browser**: a lost graphics card pauses the race, says so, and everything is sent again when it is back. Where nothing can be stored, there is one line about it and the game goes on from memory (`core/store.ts`). A hidden tab
  pauses, and sound that was taken away is asked for again.
- **Performance budget**: 60 fps on integrated graphics; no network requests once the title has been up for a moment; and these, which something enforces:

| What | At most | Enforced by |
|---|---|---|
| JavaScript before the first race, whichever venue it is at | 1 MB | the build (`vite.config.ts`) |
| JavaScript for each other venue | 60 kB | the build |
| Draw calls in a frame | 60 | `budgets.test.ts` with all of a venue in view, `pnpm perf` in a race |
| Triangles in a frame | 350 000 | the same |
| On the graphics card, also after ten changes of venue | 18 MB | `pnpm perf` |
| Geometries, textures and shaders | no more after ten changes of venue than after each has been seen once | `pnpm perf`, `pnpm worlds` |
| Longest task of the main thread on a change of venue | 50 ms | `GPU=1 pnpm perf`, on a machine of today |
| Heap left behind by a race | 1.5 MB | `pnpm perf` |

  The numbers are in `scripts/budgets.json`. Shaders of three.js that no material of ours uses are left out of the build (`scripts/slim-three.ts`), which stops at a material it does not know.

## 7. Definition of "Minimum Lovable Product"

One car, one track, and it's *fun to play twice*:

1. Title screen → race → results → retry, all without a reload.
2. The Comet drifts, and drifting feels good.
3. Neon Boardwalk is a complete, good-looking lap with a tunnel and elevation.
4. Checkpoint clock, 3 laps, lap times, persistent best lap.
5. Glam Meter and Showtime boost work and look spectacular.
6. Rex and SYNTHIA call the race in captions.
7. There is music and engine/tyre sound.
8. Keyboard and gamepad both work.
