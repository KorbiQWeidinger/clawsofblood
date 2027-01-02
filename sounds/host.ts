// The sound page: asks Blood for sounds and hands them to the speakers. How a sound is made is all in the module.
(() => {
  type Dial = { name: string; from: number; to: number; start: number; curve: number; unit: (v: number) => string };
  type Group = { title: string; /** Its word in links. */ word: string; kind: string; about?: string; first: number; loop?: boolean; dials?: [Dial, Dial]; options: [name: string, about: string, id?: number, gain?: number][]; as?: { strength: number; metres: number } };
  const percent = (v: number) => `${Math.round(v * 100)} %`;
  const metres = (v: number) => v < 1000 ? `${Math.round(v)} m` : `${(v / 1000).toFixed(1)} km`;
  const strength: Dial = { name: 'Strength', from: 0, to: 1, start: .7, curve: 1, unit: percent };
  // `first` is the number of the group's first sound in root.blood.
  // Something that gets its sound next comes first, with three options as they would sound there: `as` fixes strength and
  // distance, and each option names its own sound and a gain that makes all three equally loud.
  const groups: Group[] = [
    {
      title: 'Lightning', word: 'lightning', kind: 'Weather', first: 0, about: 'Every tap is a new strike.', dials: [strength, { name: 'Distance', from: 10, to: 3000, start: 60, curve: 3, unit: metres }],
      options: [
        ['A. Real storm', 'A sharp crack, then thunder that rolls away over the land.'],
        ['B. Electric arc', 'A zap that falls, buzzes and crackles, with a magical glow at the end.'],
        ['C. Film strike', 'The air is drawn in, silence, then a huge blow with a deep horn.'],
      ],
    },
    {
      title: 'Background music', word: 'music', kind: 'Music', first: 3, loop: true,
      options: [
        ['A. Breathing forest', 'Calm and wide: slow chords, wind and drops of glass. No beat.'],
        ['B. Heartbeat', 'A harp over a slow heartbeat. A flute joins in the second half.'],
        ['C. The hunt', 'Drums and low strings on the move. Horns rise in the second half.'],
      ],
    },
    {
      title: 'Hoozap’s hoot', word: 'hoot', kind: 'Hoozap', first: 6, about: 'Every tap is a slightly different call.', dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [
        ['A. Forest owl', 'Five soft hoots, like a real owl at night.'],
        ['B. Hoo-zap', 'He says his name: a round hoot that leaps up and bursts into sparks.'],
        ['C. Storm spirit', 'One long, deep call with thunder in the chest and an echo.'],
      ],
    },
    {
      title: 'Strong and weak hits', word: 'hits', kind: 'Fights', first: 43, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Strong', 'A deep blow with a hard edge, and cracks that break away from it.'], ['Weak', 'A dull pat, and a fizzle that goes out.']],
    },
    {
      title: 'Hoozap charges', word: 'charge', kind: 'Hoozap', first: 9, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Rising purr', 'A purr in his chest that climbs, with sparks that come faster and faster.']],
    },
    {
      title: 'Thunder Jump', word: 'thunder-jump', kind: 'Hoozap', first: 12, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Thunder crack', 'A tearing crack when he bursts, then a dry thunderclap where he lands, with a short roll.']],
    },
    {
      title: 'Feather Volley', word: 'feather-volley', kind: 'Hoozap', first: 18, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Flurry', 'Six quick cuts through the air and six small ticks where they land.']],
    },
    {
      title: 'Storm Burst', word: 'storm-burst', kind: 'Hoozap', first: 19, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Outburst', 'The air is drawn in, then a deep push and a ring of wind that runs away.']],
    },
    {
      title: 'Lightning Strike', word: 'lightning-strike', kind: 'Hoozap', first: 20, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Sky crack', 'A charge that tightens, a breath of silence, and one crack with a long roll.']],
    },
    {
      title: 'Static Feather', word: 'static-feather', kind: 'Hoozap', first: 14, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Blade', 'A flick and a blade through the air, then the crackle that holds whoever it hits.']],
    },
    {
      title: 'Storm Dive', word: 'storm-dive', kind: 'Hoozap', first: 15, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Hammer', 'The air is sucked in and holds still, then a deep blow with a long roll.']],
    },
    {
      title: 'Static Shield', word: 'static-shield', kind: 'Hoozap', first: 16, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Closing dome', 'A rising hum that locks into a held chord with a fine crackle.']],
    },
    {
      title: 'Chain Lightning', word: 'chain-lightning', kind: 'Hoozap', first: 17, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Three claps', 'Three claps of thunder, each smaller and further to the side.']],
    },
    {
      title: 'Ember Spit', word: 'ember-spit', kind: 'Fire snakes', first: 21, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Hiss and spit', 'A breath hisses in, the tongue snaps, and the coal flies off with a rush.']],
    },
    {
      title: 'Fire breath', word: 'fire-breath', kind: 'Fire snakes', first: 22, about: 'The stronger, the longer it burns.', dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Growling fire', 'A growl from the snake’s throat, with the flames over it.']],
    },
    {
      title: 'Fire blast', word: 'fire-blast', kind: 'Fire snakes', first: 23, about: 'The stronger, the larger: from the Heat Wave to the Meteor.', dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Volcano', 'The ground growls, a deep blow rolls on, and stones rain down.']],
    },
    {
      title: 'Fire Portal', word: 'fire-portal', kind: 'Fire snakes', first: 24, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Wheel of fire', 'Flames race round you in a ring, and it falls shut with a soft burst.']],
    },
    {
      title: 'Drop Shot', word: 'drop-shot', kind: 'Water dragon', first: 25, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Three plops', 'Three round plops, and a small splash for each where it lands.']],
    },
    {
      title: 'Wave Dash', word: 'wave-dash', kind: 'Water dragon', first: 26, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Surf', 'A wave swells up, races past and breaks.']],
    },
    {
      title: 'Ring Wave', word: 'ring-wave', kind: 'Water dragon', first: 27, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Stamp', 'A breath, a heavy stamp in the water, and a ring that runs off on both sides.']],
    },
    {
      title: 'Tide Jet', word: 'tide-jet', kind: 'Water dragon', first: 28, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Pressure', 'It draws breath, then a hard, dense jet with spray where it strikes.']],
    },
    {
      title: 'Whirlpool', word: 'whirlpool', kind: 'Water dragon', first: 29, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Down the drain', 'Water goes round and round, deeper all the time, and ends with a gulp.']],
    },
    {
      title: 'Tsunami', word: 'tsunami', kind: 'Water dragon', first: 30, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Wall of water', 'A hum in the ground, then a wall of water that rolls over everything and runs out in foam.']],
    },
    {
      title: 'Rock Toss', word: 'rock-toss', kind: 'Magmole', first: 31, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Rip and hurl', 'The ground crunches, a block tears loose with a crack, and off it goes.']],
    },
    {
      title: 'Burrow', word: 'burrow', kind: 'Magmole', first: 32, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Under the ground', 'Claws dig in, the ground mutters where he runs, and then it breaks open.']],
    },
    {
      title: 'Basalt Shell', word: 'basalt-shell', kind: 'Magmole', first: 33, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Plates shut', 'Plate after plate falls shut, and the last one locks with a deep knock.']],
    },
    {
      title: 'Quake', word: 'quake', kind: 'Magmole', first: 34, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['The ground splits', 'A deep blow, cracks that run off to both sides, and slabs that break through.']],
    },
    {
      title: 'Breach', word: 'breach', kind: 'Coralray', first: 35, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Great leap', 'Out of the water with a rush, a moment in the air, and down flat like a falling wall.']],
    },
    {
      title: 'Undertow', word: 'undertow', kind: 'Coralray', first: 36, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Deep breath', 'A deep current that pulls five times, each time a little higher, with bubbles drawn along.']],
    },
    {
      title: 'Skip Disc', word: 'skip-disc', kind: 'Coralray', first: 37, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Skipping stone', 'A whir, three touches on the water, each higher than the last, and a slap at the end.']],
    },
    {
      title: 'Spark Claws', word: 'spark-claws', kind: 'Joltlynx', first: 38, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Three rips', 'Three quick rips of lightning from left to right, and a snap where each lands.']],
    },
    {
      title: 'Branch Pounce', word: 'branch-pounce', kind: 'Joltlynx', first: 39, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Snarl', 'A short snarl, a push off the ground and air that rushes past.']],
    },
    {
      title: 'Branch Pounce lands', word: 'branch-pounce-lands', kind: 'Joltlynx', first: 40, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Heavy paws', 'Two thuds close together in a ring of sparks.']],
    },
    {
      title: 'Tail Orb', word: 'tail-orb', kind: 'Joltlynx', first: 41, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Waiting hum', 'The ball sings on its way, touches down like a small bell and then hums.']],
    },
    {
      title: 'Tail Orb goes off', word: 'tail-orb-burst', kind: 'Joltlynx', first: 42, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Snap', 'A hard snap, a tone that falls away, and a crackle that runs outward.']],
    },
    {
      title: 'Flying Sickle', word: 'flying-sickle', kind: 'Preysicle', first: 45, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Spinning blade', 'A thin blade rings out, and the beat of its turns goes away and comes back.']],
    },
    {
      title: 'Decoy Step', word: 'decoy-step', kind: 'Preysicle', first: 46, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Sudden frost', 'A push off the ground, air that streams past, and something that freezes at once.']],
    },
    {
      title: 'Decoy Step breaks', word: 'decoy-step-breaks', kind: 'Preysicle', first: 47, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Shattered', 'A hard crack, and pieces that ring as they fall.']],
    },
    {
      title: 'Frost Fan', word: 'frost-fan', kind: 'Preysicle', first: 48, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Breaking out', 'A shimmer, a blow, and ice that breaks out of the ground on all sides.']],
    },
    {
      title: 'Twin Scythes', word: 'twin-scythes', kind: 'Preysicle', first: 49, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Two cuts', 'One from the left, one from the right, each with the ring of a thin blade.']],
    },
    {
      title: 'Cold Grip', word: 'cold-grip', kind: 'Preysicle', first: 50, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Closing ice', 'A blow into the ground, a crack that runs away, and ice that closes with a groan.']],
    },
    {
      title: 'Clear Ice', word: 'clear-ice', kind: 'Preysicle', first: 51, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Gone', 'A breath of cold air and glass bells that climb until nobody hears them.']],
    },
    {
      title: 'Canyon Charge', word: 'canyon-charge', kind: 'Stone ram', first: 53, about: 'The stronger, the further he runs.', dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Run and ram', 'Two scrapes, hooves that get faster and faster, and a hard blow.']],
    },
    {
      title: 'Stone Ring', word: 'stone-ring', kind: 'Stone ram', first: 54, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Slab after slab', 'A stamp, and stones shoot up all round. Later they slide back.']],
    },
    {
      title: 'Horn Hammer', word: 'horn-hammer', kind: 'Stone ram', first: 55, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Horns on rock', 'He swings up, and his horns come down like a hammer on stone.']],
    },
    {
      title: 'Rock Step', word: 'rock-step', kind: 'Stone ram', first: 56, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Rising pillar', 'Rock grinds up out of the ground and locks. Later it grinds back down.']],
    },
    {
      title: 'Mountainfall', word: 'mountainfall', kind: 'Stone ram', first: 57, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['The mountain falls', 'The sky mutters, boulders howl down, and each one bursts on the ground.']],
    },
    {
      title: 'Shard Volley', word: 'shard-volley', kind: 'Ice wolf', first: 58, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Shard Volley', 'Six cracks in a row, six shards that whistle away and shatter.']],
    },
    {
      title: 'Frost Lunge', word: 'frost-lunge', kind: 'Ice wolf', first: 59, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Frost Lunge', 'A crack that runs ahead over a frozen lake, and paws that glide over it.']],
    },
    {
      title: 'Frost Howl', word: 'frost-howl', kind: 'Ice wolf', first: 60, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Frost Howl', 'The wolf howls, others answer from far away, and the cold runs out cracking.']],
    },
    {
      title: 'Glacier Bite', word: 'glacier-bite', kind: 'Ice wolf', first: 61, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Glacier Bite', 'Ice creaks, jaws snap shut, and all of it breaks.']],
    },
    {
      title: 'Shard Ring', word: 'shard-ring', kind: 'Ice wolf', first: 62, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Shard Ring', 'A ring of glass, and shards that pass your ears again and again.']],
    },
    {
      title: 'Whiteout', word: 'whiteout', kind: 'Ice wolf', first: 63, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Whiteout', 'Snow whirls up all round and settles to a whisper.']],
    },
    {
      title: 'Prism Beam', word: 'prism-beam', kind: 'Scorpyst', first: 68, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Light gathers and leaves', 'Chime after chime in its sting, then one bright ray.']],
    },
    {
      title: 'Wall Dart', word: 'wall-dart', kind: 'Scorpyst', first: 69, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Off the rock', 'Its feet scratch over the rock, and it is gone through the air.']],
    },
    {
      title: 'Wall Dart lands', word: 'wall-dart-landing', kind: 'Scorpyst', first: 70, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Holds on', 'A hard knock, and claws that bite into the rock.']],
    },
    {
      title: 'Geode Burst', word: 'geode-burst', kind: 'Scorpyst', first: 71, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Glass out of rock', 'A hum that grows, a crash of glass, and crystals that ring as they grow.']],
    },
    {
      title: 'Tail Spike', word: 'tail-spike', kind: 'Scorpyst', first: 72, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Chisel into glass', 'The tail whips over its back, and the sting goes in.']],
    },
    {
      title: 'Geode Guard', word: 'geode-guard', kind: 'Scorpyst', first: 73, dials: [strength, { name: 'Distance', from: 1, to: 300, start: 5, curve: 2.5, unit: metres }],
      options: [['Panes of light', 'Pane after pane swings open, the shield hums, and at the end it rings out.']],
    },
    {
      title: 'Wind over the ice', word: 'ice-wind', kind: 'Rimefall', first: 66, loop: true,
      options: [['Hollow howl', 'A low push with a thin howl in it that wanders up and down.']],
    },
    {
      title: 'Cracking ice', word: 'ice-crack', kind: 'Rimefall', first: 67, about: 'Every tap is another crack.', dials: [strength, { name: 'Distance', from: 5, to: 600, start: 120, curve: 2, unit: metres }],
      options: [['Singing ice', 'The ice splits and sings: tones that fall, and the shores that send them back.']],
    },
    {
      title: 'Waterfall', word: 'waterfall', kind: 'Voltwood', first: 10, loop: true, about: 'Right beside it. In the forest it gets quieter and duller with distance.', as: { strength: 1, metres: 0 },
      options: [['Silver thread', 'A thin, bright rush with single drops that land in the pool.']],
    },
    {
      title: 'Trailer', word: 'trailer', kind: 'Music', first: 76, about: 'One piece for the whole trailer.', as: { strength: 1, metres: 0 },
      options: [['Two taps', 'Two taps on the nest and three small answers. At the end the same taps, and no answer.']],
    },
    {
      title: 'Wind in the leaves', word: 'wind', kind: 'Voltwood', first: 11, loop: true, about: 'With gusts of its own. In the forest it follows the gusts that move the leaves.', as: { strength: 1, metres: 0 },
      options: [['Deep breath', 'The whole wood breathes: a deep, wide rush through the crowns.']],
    },
    {
      title: 'Waves on the beach', word: 'waves', kind: 'Coralmere', first: 74, loop: true, about: 'It comes up as you leave the forest for the lagoon.', as: { strength: 1, metres: 0 },
      options: [['Calm sea', 'Small waves run up warm sand and draw back with a little foam.']],
    },
    {
      title: 'Lava', word: 'lava', kind: 'Cinderscar', first: 75, loop: true, about: 'It comes up as you get to the basalt steps.', as: { strength: 1, metres: 0 },
      options: [['Below the crust', 'A dark roll, thick bubbles that burst, and cooling stone that crackles.']],
    },
    {
      title: 'Wind in the canyons', word: 'canyon-wind', kind: 'Echospire', first: 64, loop: true, about: 'With gusts of its own. In the canyons it follows the gusts that move the plants.', as: { strength: 1, metres: 0 },
      options: [['Singing rings', 'A low wind between walls, and in it the notes of far stone rings.']],
    },
    {
      title: 'Crystals', word: 'crystals', kind: 'Echospire', first: 65, loop: true, about: 'Right beside them. In the canyons they get quieter with distance.', as: { strength: 1, metres: 0 },
      options: [['Glass choir', 'A soft chord that beats slowly, with single grains that ring high above it.']],
    },
  ];

  const note = document.getElementById('note')!;
  const fail = (e: unknown) => { console.error(e); note.textContent = `The sound could not be played: ${(e as Error).message}`; };

  // Each group has a worker of its own, so that nothing waits for music.
  const { audio, out } = Sound.speakers();

  // The colours of the menus, see engine/look.ts.
  const [LIT, REST] = ['--accent', '--edge'].map(n => getComputedStyle(document.documentElement).getPropertyValue(n)); Look.page(document.querySelector('main')!);
  const picture = { play: 'M6 3.5v17l14-8.5z', stop: 'M5 5h14v14H5z' };
  type Voice = { source: AudioBufferSourceNode; gain: GainNode; start: number; long: number; loop: boolean };

  const option = (group: Group, at: number, make: (o: SoundOrder) => Promise<SoundMade>, dialled: () => [number, number], quiet: Set<() => void>) => {
    const [name, about, id = group.first + at, loud = 1] = group.options[at], box = document.createElement('div');
    box.className = 'glass option';
    box.innerHTML = '<button type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path/></svg></button><h3></h3><p></p><canvas aria-hidden="true"></canvas><small></small><small></small>';
    const button = box.querySelector('button')!, path = box.querySelector('path')!, canvas = box.querySelector('canvas')!, [small, uses] = box.querySelectorAll('small');
    box.querySelector('h3')!.textContent = name; box.querySelector('p')!.textContent = about;
    // Taken from the one place that decides it, so it is always true.
    const used = [...Object.values(Sound.events), ...Object.values(Sound.lasting), ...Object.values(Sound.scenes), ...Object.values(Sound.films)].filter(e => !group.title.startsWith('Next') && e.id === id && e.when);
    const list = (later: boolean) => used.filter(e => !!e.later === later).map(e => e.when).join('; ');
    uses.textContent = [list(false) && `Used for: ${list(false)}.`, list(true) && `Planned for: ${list(true)}.`].filter(Boolean).join(' ');
    let voice: Voice | null = null, shape: number[] = [], ask = 0, kept: Promise<AudioBuffer> | null = null;

    const show = () => {
      path.setAttribute('d', voice ? picture.stop : picture.play);
      button.setAttribute('aria-pressed', String(!!voice)); button.setAttribute('aria-label', `${voice ? 'Stop' : 'Play'} ${name}`);
    };
    const draw = () => {
      const w = canvas.width = Math.round(canvas.clientWidth * devicePixelRatio), h = canvas.height = Math.round(canvas.clientHeight * devicePixelRatio), g = canvas.getContext('2d')!;
      let done = 0;
      if (voice) { const t = Math.max(0, audio.currentTime - voice.start); done = voice.loop ? t % voice.long / voice.long : t / voice.long; }
      const bars = shape.length || 120, step = w / bars;
      for (let i = 0; i < bars; i++) {
        const tall = Math.max((shape[i] ?? 0) * h, devicePixelRatio);
        g.fillStyle = voice && i / bars < done ? LIT : REST;
        g.fillRect(i * step, (h - tall) / 2, step * .66, tall);
      }
      if (voice) requestAnimationFrame(draw);
    };
    const stop = () => {
      ask++; button.removeAttribute('aria-busy');
      if (voice) { voice.source.onended = null; voice.gain.gain.setTargetAtTime(0, audio.currentTime, .02); voice.source.stop(audio.currentTime + .15); voice = null; }
      show(); draw();
    };
    quiet.add(stop);
    const calculate = async () => {
      const [strength, metres] = dialled();
      const m = await make({ id, strength, metres, seed: 1 + Math.floor(Math.random() * 65000), rate: audio.sampleRate });
      const n = m.left.length, buffer = await Sound.buffer(m);
      shape = Array.from({ length: 120 }, (_, i) => { let top = 0; for (let k = Math.floor(i * n / 120); k < Math.floor((i + 1) * n / 120); k += 5) top = Math.max(top, Math.abs(m.left[k])); return top; });
      small.textContent = `${buffer.duration.toFixed(1)} s${group.loop ? ' loop' : ''}, calculated in ${(m.ms / 1000).toFixed(2)} s`;
      return buffer;
    };
    // Music is always the same, so it is calculated once, ahead of the first tap.
    const ready = () => kept ??= calculate().catch(e => { kept = null; throw e; });
    button.onclick = async () => {
      // An iPhone only allows sound that is asked for during a tap, so this comes before any waiting.
      if (audio.state !== 'running') audio.resume().catch(fail);
      if (voice || button.hasAttribute('aria-busy')) return stop();
      for (const other of quiet) other();
      const mine = ++ask;
      button.setAttribute('aria-busy', 'true');
      try {
        const buffer = await (group.loop ? ready() : calculate());
        if (mine !== ask) return;
        const source = audio.createBufferSource(), gain = audio.createGain();
        source.buffer = buffer; source.loop = !!group.loop; gain.gain.value = loud; source.connect(gain).connect(out);
        source.onended = () => { voice = null; show(); draw(); };
        source.start();
        voice = { source, gain, start: audio.currentTime, long: buffer.duration, loop: !!group.loop };
        note.textContent = '';
      } catch (e) { if (mine === ask) fail(e); }
      if (mine === ask) { button.removeAttribute('aria-busy'); show(); draw(); }
    };
    show();
    addEventListener('resize', draw);
    return { box, ready: () => ready().then(draw), draw };
  };

  const dialsOf = (group: Group, values: [number, number]) => {
    const dials = document.createElement('div'); dials.className = 'dials';
    group.dials!.forEach((d, i) => {
      const label = document.createElement('label'), out = document.createElement('output'), input = document.createElement('input');
      input.type = 'range'; input.min = '0'; input.max = '1'; input.step = 'any';
      input.value = String(((d.start - d.from) / (d.to - d.from)) ** (1 / d.curve));
      const read = () => { values[i] = d.from + (d.to - d.from) * Number(input.value) ** d.curve; out.textContent = d.unit(values[i]); input.setAttribute('aria-valuetext', d.unit(values[i])); };
      input.oninput = read; read();
      label.append(d.name, out, input); dials.append(label);
    });
    return dials;
  };
  const startOf = (group: Group): [number, number] => group.as ? [group.as.strength, group.as.metres] : group.dials ? [group.dials[0].start, group.dials[1].start] : [0, 0];
  const page = document.getElementById('groups')!, numberOf = (group: Group) => String(groups.indexOf(group) + 1).padStart(3, '0');
  const asked = new URLSearchParams(location.search), one = groups.find(g => asked.has(g.word));

  // One sound with all of its options, or the index of all of them, made of the same tiles as every other index: see site/look.css.
  if (one) {
    document.title = `${one.title} · Claws of Blood`; document.querySelector('main')!.classList.add('sounds');
    document.querySelector('h1')!.textContent = one.title; document.getElementById('kind')!.textContent = `${numberOf(one)} · ${one.kind}`;
    const back = document.querySelector<HTMLAnchorElement>('a.back')!; back.href = './'; back.textContent = 'Back'; document.querySelector('nav')?.remove();
    if (one.about) { const p = document.createElement('p'); p.textContent = one.about; page.append(p); }
    const values = startOf(one); if (one.dials) page.append(dialsOf(one, values));
    const { make } = Sound.workshop(), quiet = new Set<() => void>(), options = one.options.map((_, i) => option(one, i, make, () => values, quiet));
    page.append(...options.map(o => o.box));
    for (const o of options) { o.draw(); if (one.loop) o.ready().catch(fail); }
  } else {
    page.className = 'grid'; const quiet = new Set<() => void>();
    const tiles = groups.map(group => {
      // The one that is heard in the game stands for the others.
      const heard = group.options.findIndex(([, , id], i) => [...Object.values(Sound.events), ...Object.values(Sound.lasting), ...Object.values(Sound.scenes), ...Object.values(Sound.films)].some(e => e.id === (id ?? group.first + i) && !e.later));
      const values = startOf(group), it = option(group, Math.max(0, heard), Sound.workshop().make, () => values, quiet);
      const pane = document.createElement('div'); pane.className = 'line glass';
      pane.innerHTML = '<div class="tile"><div class="wave"></div><i></i><a><b></b></a><span></span></div>';
      pane.querySelector('.wave')!.append(...it.box.querySelectorAll('canvas, button'));
      pane.querySelector('i')!.textContent = numberOf(group); pane.querySelector('b')!.textContent = group.title; pane.querySelector('span')!.textContent = group.kind; pane.querySelector('a')!.href = `?${group.word}`;
      page.append(pane); it.draw(); return { ...it, loop: group.loop };
    });
    // Their waves come one after the other, the long ones last, so that the page can be used meanwhile.
    void (async () => { for (const it of tiles.sort((a, b) => +!!a.loop - +!!b.loop)) await it.ready().catch(fail); })();
  }
})();
