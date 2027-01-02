# Creatures

How a creature is made, using Hoozap as the example. The steps to follow are in the skill `build-creature`.

## Folders

    creatures/hoozap/         one Blood package: the bird standing still
      shape/                  grows the mesh from a seed
      look/shaders.blood      paints it
      rig/rig.blood           its joints, moved by the graphics card
      host.ts                 the page that shows it alone
      inspiration.png         the picture Korbi approved
    creatures/hoozap/moves/   a second package: how he moves
    play/                     the game, where creature and biome meet

A second creature gets the same folders and changes nothing in the first one. Its addresses are lines in `site/pages.txt`:

    assets/creatures/x | creature | X | A sentence or two about it. | | 4 | Its kind | the creature it evolves from, if any
    assets/creatures/x/3d | creatures/x | X in 3D | What it shows. |

The first line is its entry in the index of creatures, see `docs/menus.md`.

A later form, such as `creatures/thunderhoo/`, is a package of its own that began as a copy of the base form. What only he has stands in its own files: `shape/storm.blood` and `look/storm.blood`. How he comes about is one file in `creatures/evolutions/`.

## Facts and numbers

`engine/rules/` holds the records that all creatures share. It knows none of them. A creature's package becomes a member of `workspace.blood` to use it.

- **`Form`** (`form.blood`) is one form of a creature: number, name, element, the level that opens it, size, speeds, how high it flies, its attacks, and where it fares otherwise than the rest of its element (`ways`). A creature answers `form(stage)` with it. What an evolution unlocks is a number there, never an `if` in the rules. What only one creature needs stands in a record of its own beside it.
- **`Facts`** (`attack.blood`) is one attack: number, name, type, element, level, cost, damage, reach and times.
- **Every attack has rules for where it works** (`place.blood`; Korbi, 1 January 2027: "Not all attacks must work everywhere and we should be able to register an alternate animation", and "make this generic and add higher level rules that can be configured ... composable as well"). A rule (`rules.Rule`) says when it holds and what becomes of the attack then: it `WORKS`, is `CHANGED` (works but looks different) or `FAILS`. Rules are tried in turn and the first that holds counts; `unless` turns one around, `also` ties it to the next one, so that both have to hold. An attack has up to four of its own (`Facts.rules`), asked first, and can share a named set with others below them (`Facts.shared`, such as `rules.NEEDS_SURFACE`). Without rules it works everywhere, so a new creature needs nothing. The only kind of rule today is `AT`, about the place: `ON_LAND`, `ON_WATER`, `LOW` (in the air close above either), `ALOFT` and `UNDER` water, told from the height above whatever is below, never from a biome's name. **A new kind of rule** (the level of the owner, how deep he is, warm or ice water: asked for later) is a number beside `AT`, a line in `Rule.holds`, and what it asks about in `rules.Scene`, which every attack carries along (`Attack.scene`), also to the other players' screens (`told_attack` in `play/rivals.blood`). Where an attack fails it is tried: it costs a quarter (`TRIED`), hits nobody and is over sooner. With `fizzles` it has a look of its own for that (the Tsunami's water that only wobbles), without it its owner shakes it off as he does when too tired. A pose or a drawing asks `Attack.fails()` and `Attack.changed()` to show something else. `play/beasts.blood` (`site`, `plan`) sets the scene for every creature in the game; a creature's own page with its own `start` has to ask `rules.judge` itself.
- **`Wish`** and **`Spot`** (`near.blood`) are what a creature is asked to do and what a biome says about a place.
- **Numbers follow from the family** and are never used again: family f has the creatures 3f + 1 to 3f + 3 and the attacks 16f to 16f + 15. Hoozap is family 0, the water dragon 1, the fire snake 2, then Joltlynx, Coralray, Magmole, the ice wolf, Preysicle, the stone ram and Scorpyst (9). The family is also the species in what a player keeps.
- **An attack of another family is borrowed by its number**, never copied.
- Each creature has a test with `assert rules.wrong(all its forms, its own attacks) == ""`. It finds wrong numbers, missing names and times that don't fit.
- **What beats what** stands in `elements.blood`: a new element is one line there.

All creatures use these records. Hoozap still has a `Wish` of his own, and `creatures/hoozap/moves/elements.blood` keeps the old names of the elements until `play/` uses the new ones.

## Into the game

Everybody in the game is a `Bird` of `creatures/hoozap/moves/`: that is the body all rules know, with place, speed, stamina and `form`, the number of the creature counted from 0. What a family does differently stands in `play/`:

- **`families.blood`** is the list of families: which exist, what a form gives, what it is made of, and who can begin as it. Who lives in which biome stands in the biome's row in `biomes.blood` (`home`: every family that lives there, how many of a hundred squares of land are home to one of it, and how many wild ones may be around a player at once; several families can share a biome). The helper takes `families.blood` too, so it knows no land and no attack. **`beasts.blood`** asks each family for its own rules: its body, the facts of any attack, which attacks somebody of a level has, whom one reaches.
- **`limbs.blood`** moves everybody who is not at home in the air (`soars` in `families.blood`): it asks the family's own body what it does, tells it what the land is like, and writes the result into the `Bird`. It also lets the family's own attacks begin and hit.
- **`creatures/puddrake/game.blood`** is the part of it for the water dragons: walking, swimming, leaping and flying by their own `Dragon`, on the land as `Floor.lies` tells it. A dragon stays a `Bird` on `.Ground` while it swims; only on its wings it is in the air. It also hands the drawing the water of their attacks, which `creatures/puddrake/moves/pour.ts` draws for the page of moves and, called by `plug.ts` beside it, for the game.
- **Who can fly where** is answered in one place, `can_fly` in `beasts.blood`, by form and biome. Whoever can't fly where he is pays twice as much for each further leap he makes in the air, ×2, ×4, ×8, until he lies on something again (`dearer`; Korbi, 31 December 2026). A leap down costs the normal price. Whoever can fly pays the same each time. Any dash that carries a creature without wings upward has to ask it, as `Limbs.way_of` does. One dash lifts him at most `rules.RISE` (12 m), what he still rises after it included, and a chain ends `Form.leaps_to` (50 m, per creature) above what he last stood on (`Limbs.set_off`): `Limbs.lunge` in `feet.blood` shortens the dash, and `Limbs.leapt` counts it (Korbi, 2 January 2027).
- **Tops carry them.** A snake lands on trunks and pillars that are wide enough (`Wood.seat`).
- **`creatures/slizzle/game.blood`** is the part of it for the fire snakes: a `Snake` over the ground, up and down faces and through the air, and `fire`, from which both what is seen of their attacks and what moves them comes.
- **`flames.blood`** hands the drawing the joints of a long body (`play_limbs`), which its family tells in `Long.numbers`. Its `SCENE_F` puts painted colours, such as fire, into the forest's light.
- **`forms.ts`** has a line for every form: the package that draws it, its size, its triangles and its looks. **`attacks.ts`** has one for every attack.
- **Kept and sent**: a creature a player owns is a species and a seed, and each species has a level of its own (`kept.blood`). Messages between players hold 8 bits for the creature and 10 for the attack, enough for 64 families.

### Adding a line

**A creature is plugged into the game** (Korbi, 1 January 2027: "we should not need to touch outside or specific code to integrate a creature. It is build a creature and all its requirements like dash moves, spawn in and out, … and finally just plug it in."). The creature itself is `creatures/<name>/` with its `moves/`. Its plug is one folder, `play/creatures/<name>/`, named as the creature's folder (the first one's, where one package grows a whole line), with two files: `game.blood`, its side of the rules, and `plug.ts`, what the page has to know of it. Joltlynx is the one to copy, the owls (`hoozap`) for somebody who is at home in the air and brings his own flight, the water dragons (`puddrake`) for a line of three forms that swims, flies and evolves, and the fire snakes (`slizzle`) for a long body without feet. Outside of where it is registered no shared file of the game names a plugged creature; `check.sh` fails when one does. Still outside the two folders for a creature that needs it: the steps of an evolution in `creatures/evolutions/`, and its sounds in `sounds/`. (Blood reads only a package's own files, so the plug lies in `play/` and not in the creature's folder.): they are what everybody else is measured by.

**What took the six lines of 2 January 2027 longest**, so read it first: the family number is not free, the creature's own book fixes it (its first form's number, less one, divided by three). A test in another biome than Voltwood is named `the one world: …`, begins with `if !border.OPEN { return }` and runs in `build/world/play` after `biomes/world.sh copy`. Test files share one namespace with every other test. An entrance a creature does not have of its own is handed out by its own row (`hoozap_moves.birth_shader(0)`, `(1)` and `death_shader()`), never by a bare shader number: a wrong number stops the whole page from starting, and only opening the built page shows it. A mesh that stands on height 0 sets `grounded` in its row and says in its form how high its middle is (`soles`). The new family goes into `FORM`, `SMALL` and `FAMILIES` in `.claude/skills/check-look/cases.js`.

**Registering it**, outside the two folders:

1. `play/package.blood`: the package of its moves. It must be a member of `workspace.blood`.
2. `families.blood`: its number (the species, never changed), a line in `form_of` and in `known`. In `biomes.blood`: its line at its home (`in_voltwood` and so on), with how often it is met there. Everything else about forms follows from its `rules.Form`: levels, points, element, wings, what it begins with and can learn. So `begins` and `knows` have to be complete there. `starts` stays as it is unless Korbi wants another starter. The helper reads this file, which is why it is apart.
3. `kin.blood`: one line in `kin` that calls its row, and one entry in `Bodies` for what it keeps of its own. The test "every family of the game has a complete row in the one list" fails until this and the other two agree.

**Its rules, in `game.blood`**

4. **Its row** (Korbi, 31 December 2026: "one list where a creature is registered"; 1 January 2027: "one socket for all creature types"): a function that returns a `Kin`. It starts from `plain(FAMILY)`, which only has what everybody shares, and replaces what is its own: `Kin { facts: ..., frame: on_legs, ..plain(FAMILY) }`. Blood has no inheritance; a record of functions with a plain one to start from is what stands in for it. The entries: the book of its attacks (`facts`), its body (`frame`; `on_legs` for whoever stands on its soles), who an attack is aimed at (`plan`), which way it then takes and how far that is free (`way_of`), where its shots leave it (`leaves`), its `Gait` (`mirror`, `hover`, `step`, `follow` and the joints of its pose), its shaders by its own count (`shader`), and what only some need: `holds` (it holds on to something, as Joltlynx to a trunk), `poised` (where it is as its attack sees it), `chooses` (which attack a wild one takes and when), `learns` (whether wild ones get their attacks level by level) and `reaches` (whether a wild one tries its strike from where it is). Something new that only one creature can do becomes a new entry with its plain answer in `plain`, never a branch in a shared file. A long body that lies along the way it came, like the snakes', also fills `Gait.long` with a `Long` (`at`, `lays`, `trails`, `frame`, `numbers`) and says in its `rules.Form` how `long` it is; `climbs` there is how high a wall belongs to its way. With that the title, the camera, aiming, trunks and the drawing know it.
   Its own state is a struct in `game.blood`, kept in `Limbs.own`. For whoever goes on feet the helpers in `feet.blood` do the work around its own step: `sets_out`, `arrives` and `stands`. `step` moves the player and the wild ones, `follow` the other players. What comes of it is written into the `Bird`.

**What the shared rules already do for it**

5. **Movement goes by the kind of ground, never by the biome.** Every biome says what lies at a place (`rules.Spot.kind`: firm, water, lava, snow, ice), and how warm it is there (`HEAT` in its `place.blood`). **Everybody can go everywhere** (Korbi, 2 January 2027: "They should generally be able to enter all places instead of being blocked", and "The jump out of places when you can not be there should disappear from the game!"). Who is not made for a place struggles there, by `engine/rules/fare.blood`: a `rules.Way` says by the same rules as an attack where it holds, and the `rules.Fare` that follows says how fast he is, how hard to steer (`turns`, `sways`), how deep he lies in it (`sinks`), what he loses (`hurts`, `after`, `tires`), how well he heals and what is seen of it (`shows`: steam, melting drops, sparks, bubbles; the look of each in `rules.look`, drawn for all by `play/places.blood`). **Every element has its ways (`ways_of`), so a new creature writes none**; what is its own goes into `Form.ways` and is asked first, as the ice wolves' who swim in cold water. A place never takes the last tenth of somebody's health, and whoever is steered by the computer stays out of what hurts him. `Form` still has `wade` and `swim` for water, `fly` and `ceiling` for the sky. `Floor.lies` in `feet.blood` is the one place that says what bears him. **Diving follows like flying** (Korbi, 31 December 2026): `Limbs.dive` in `feet.blood` turns the stick of whoever is under water into a wish as in the air, the stick turns him and takes him up and down, nothing lifts him by itself, and the camera stays behind him; a line's own swimming only has to obey `Wish.free`. `Limbs.treads` applies his `Fare`, and `Limbs.quick` is how fast it is right now. **Walls** (`play/walls.blood`): everybody on feet pulls himself up a step of `Form.scales` metres, also out of a leap or a dash, and whoever has `Form.runs_up` runs up higher walls for so many seconds, falls off backwards, lies on his back and turns over. While that lasts his body moves as another player's does (`Gait.mirror`), so no creature writes anything for it; `Bird.posture` tells the others. So a new creature sets numbers in its `rules.Form` and writes nothing for water, lava, mist, snow or ice, and a new biome only tells its kinds of ground and its heat. Who has wings flies; who has none leaps with the flap button and with a dash, each leap in the air at twice the price. The snakes ask `Floor.bears` and their own `holds_up` for what carries their long body. `Wood.taken` says what stands in the way. `Limbs.swims` in `feet.blood` says who is in the water, for the camera and the picture: whoever has a `swim` in his record while his line says so in `Limbs.feet.floats`, which a line that swims writes in every step, also when it only follows another player.
6. `wild.blood`, `settle_on_foot`: where wild ones may stand; who can swim may stand in water. `on_foot.blood`: which attack they take when, if the general choice doesn't fit; only Blaze Lunge is used against somebody higher up. `Wild.step` lets wild dragons turn away from what stops them.
7. A dash that runs along the ground or leaves it, like the lunge of the snakes, needs nothing but its numbers (`fast`, `wide`, `arc`, `skims`, `push`, `stun`, `vanishes`): `dash_of` in `feet.blood` reads them; `rides` and `run_into` do the rest, and `begins` in `rivals.blood` takes from them when it comes by on the other screen. `skims` is for one whose arc is only there over the ground and the water, as the Wave Dash's. A dash that hurts always needs `fast`: without it `begins` takes it for one of the two that the owls' own book moves, the Thunder Jump or, with `weak`, the Storm Dive.
8. A borrowed attack is worked out with the body of its lender (`snake_of`, `wave`): where its mouth is and how high it stands has to come from the borrower.
9. `lasting.blood`: what an attack leaves with somebody for a while, whatever he does next: a guard that lets only a part of each hit through (all around or only before him), hiding, so that nobody can aim at him until he strikes or is hit, and being slower. It names no attack: what one leaves are numbers in its facts in its creature's own book (`after`, see `rules.After` in `engine/rules/attack.blood`; for how long, how much gets through, from which side, how much slower), with a least and a most in `limits` like all others. Every device works it out from the attack itself, so nothing more is sent. A burst that goes along with its owner says `follows` in its facts.
10. `net/words.blood`: the next free `VERSION`, because older pages don't know the creature. `RULES` in `kept.blood` stays: note and helper accept all ten species already.

**Its look, in `plug.ts`**

One call, `Plugs.add({ ... })`, see `Plug` in `play/plugs.ts`: its family, its forms (`soles` and `unit` are those of its `rules.Form`), its looks and type, how it comes into the world (`way`), its attacks for the menu and their cards (`moves`; `sign` is what stands on the card, see `play/signs.ts`; `form` is the first form that can have an attack, `borrows` what it takes from another family's book), its sounds (`cries`, `breaks`), and `attacks`, which gets ready what its own attacks are drawn with and returns what draws them in every picture, one creature after the other by the number `layer` in its plug: fire 0, water 1, lightning 2, the owls 3, so that the higher one lies over the lower. Its shaders are `Plugs.shader(family, n)`, the `n` of its row's `shader`. A script it needs, such as the one its own pages draw its attacks with, is named in a `/// <reference path>` line at the top. What only some need is left out otherwise: colours of its own (`tint`, `dawn`), a mesh for each one (`afar`), how much it sways (`sways`), sparks and static in its feathers (`crackles`) and the eggs in the nests (`eggs`). `play/build.sh` finds every folder in `play/creatures/`, builds the packages its forms come `from` and puts the plugs into one script, so nothing is added to `build.sh` or `page.html`.

4. Its pose is 28 numbers and 8 more, in `Pose.joints` and behind `FEET`; its module turns them into joints (`<name>_bones`). Only a long body sends more, through `play_limbs`.
5. Its effects: one export of its `game.blood`, like `play_jolts`, writes them for all who are there, and `attacks` in its `plug.ts` draws them with the shader of the creature's own package. They are drawn from the same attack that hits, so that what looks like a hit is one.
6. Each line has a way of its own to come into the world, made of what it is made of: lightning for the Hoozap, a whirl of embers and a pillar of fire for the snake, a ball of water that bursts for the dragon, lightning that runs in over the ground in leaps for the Joltlynx. Its two vertex shaders, particles and ribbons, stand in `creatures/<name>/moves/birth.blood`, and `way` in its plug names them. How it leaves when it is beaten is `gone` there, with `dust` particles: the owls' `death_shader` or its own, as one of its row's shaders.
7. A form that evolves: `evolves` in its plug names the step and its sound. The steps themselves are finished in `creatures/evolutions/`, which all lines share.
8. `collection.ts` and `controls.ts` need nothing, unless a button means something else for it (`swims`).

**Before it is called ready**

- Tests: walking, leaping and falling at edges, in shallow and deep water, in lava and in mist, in all five biomes (`world_tests.blood`); it goes into all of them and gets on there (`going_tests.blood`) and never stands still where the ground changes. Wild ones appear only in their home, in the form of their level. Each attack hits on both screens (`rivals_tests.blood`), also somebody higher, lower and crossing its way. Add the family to `MEET` in `sight_tests.blood`, which measures how far each attack was drawn from the body it hurt.
- By hand on the built page: `?level=40&species=N` begins as one. Play it on the title, in its home and in another biome, with every attack; evolve; fight a wild one, win it, switch to it; meet somebody online with two browsers.
- An older saved game still opens, and other species keep their level.

## Shape

The bird is a mesh of about 100,000 triangles, grown in Blood in this order:

1. **Masses** (`shape/bodywork.blood`): torso, thighs, arms, feet as rounded limbs, with sizes traced from the inspiration picture.
2. **One skin** (`shape/skin.blood`): a closed net of nearly even squares round all masses. It bends well, and every point still knows which mass it lies on.
3. **Hard parts** (`shape/face.blood`): eyes, lids, beak, claws.
4. **Long blades** (`shape/blades.blood`): wing and tail feathers and ears, traced from the picture.
5. **Coat** (`shape/tufts.blood`): one stream of feathers from beak to tail, each overlapping the next like roof tiles.
6. **Effects** (`shape/arcs.blood`): small bolts between feathers, drawn last and added on top.

`shape/kit.blood` holds the mesh, the materials, the hashes and the small geometry helpers.

The rest pose is straight and symmetric, like a figure modelled for a rig. A pose from the picture is an extra, never the base.

## Look

Light is painted, not measured: soft gradients between chosen colours and strong coloured rims, all in the fragment shader. There are no textures and nothing is drawn over the finished picture. Colours are picked as they appear on the screen.

**Every creature is painted by the same hand.** What the look pass of all lines found:

- Each repeated piece, a feather, scale, plate or shard, has a dark root, a light free edge, a thin worn rim and the shadow of its neighbour. Flat colour with one broad highlight looks like a plastic toy. Hardly any gloss; coloured rims carry the light. Shade goes toward a deep colour, never grey, and nothing is pure white.
- Eyes lie deep between nearly black lids, with the upper lid's shadow, light pooled low in the iris, a dark ring round it and one highlight that the lid does not cover.
- A line grows up in its face: the first form has large round eyes, a high brow and a smile; the last has smaller eyes for its head, small or slit pupils, a low straight brow that touches the lid, a mouth that turns down and something that rises above its head. One number per form for each of these.
- Judge a last form from straight ahead and at the size it has in the game, 200 pixels high. Nothing large lies in one plane: wings, fins and frills bend, so that the side view shows a fan.

What glows does so for a reason. At rest the wings are dark; charging adds a few bolts and a subtle glow at their lower edges.

## One seed, one bird

`grow(seed, form)` always gives the same bird. Seed 0 is the standard one.

- `feature(seed, name)` in `shape/kit.blood` gives each feature its own number, `trait_of` the same from -1 to 1.
- **Masses and joints are the same for every bird**, so one rig and one set of moves fit all. A seed reaches only plumage, markings, colour and size, and size stays within 6%.
- Rare looks and their odds are one table, `ONE_IN` in `shape/looks.blood`. They change the look, never the strength.
- Colour, size and markings are a few numbers for the shader and cost nothing. Another plumage is another mesh: about 140 ms and 3.5 MB, so a crowd shares a few.

**Many at once.** `form` 0 is the whole bird with about 100,000 triangles, `form` 1 has about a quarter and `form` 2 about a tenth, for birds
further away. A lighter form has fewer and larger feathers from the same features, so outline, face and colours stay the same. A shape that
adds feathers asks `Mesh.pick(full, light, far)` for its numbers. `play/flock.ts` draws all birds of a picture, chooses their form by
distance and keeps the sum below a limit; players come before wild ones. A mesh grows in a worker and appears when it is ready.

**The egg** is in `creatures/hoozap/egg.blood`: a shell in sixteen pieces and its own small shader. One number, the seconds since hatching, moves
all of it, so an egg looks the same to everyone. `?hatch` behind the game's address starts at a nest where an egg hatches about every twelve seconds. For
pictures with `#hold`: `flight.nest(metres, seconds)` goes to the next nest, `flight.wait(seconds)` lets time pass while the camera stays.

## Rig

`rig/rig.blood` holds the joints as GLSL. They get their numbers in the uniform `rig`, and the top of the file says what each one means.

- One number says how much the creature moves at all. At 0 it is the rest pose, and its picture is the same pixel by pixel as without a rig. That check is what lets the look and the moves be worked on separately.
- Each vertex carries in `pull` how far it goes along with a joint.
- A solid part turns as one piece: the head turns whole and only the neck twists. Feathers never stretch.
- Joints and proportions are fixed once moves exist. Changing them changes every move.

- Feet go to places, not angles: `feet` says where each foot is, and the leg follows. A standing foot moves back under him exactly as fast as he runs (`gait` and `Bird.foot` in `ground.blood`), so it never slides. A test holds that.

## Moves

A move is three things, each in its own file:

| File | What it does | What it does not know |
|---|---|---|
| the rules, `flight.blood` in the air and `ground.blood` for landing, walking, running and leaping | turns a wish (turn, climb, flap, dive; on the ground how fast and which way) into movement | which world it is in, how it is drawn |
| `pose.blood` | turns the movement into numbers for the joints | the rules' inside |
| `camera.blood` | follows softly, turns and zooms as the player asks, stays where it was turned and drifts back only while he moves on | |

**Every move can be seen alone** at `/assets/creatures/hoozap/moves`, one of them with `?move=dive`, also in slow motion. `show.blood` flies each with a fixed player in calm air, `moves.ts` lists them. A new move needs one arm in `part` (`show.blood`) and one line in `LIST` (`moves.ts`) whose `id` is the number of that arm.

The rules are told about the world in `Around`: how the air moves there, how high the ground is now and a little ahead, how it slopes, and whether he may land. **Whoever puts a creature into a biome fills `Around` and changes neither.**

That happens in one file, `play/land.blood`, the only place where creature and biome meet:

- `Sky.around` fills `Around` from the biome's ground and wind, and adds rising air.
- `Floor.meet` (`play/floor.blood`) adds the ground exactly as the forest draws it, the slope, the water and whether he can land.
- `Wood.root` knows how high the roots of a tree reach at a place. They are the drawn ones (`voltwood.roots`), and solid for everybody: `holds_up` in `play/creatures/slizzle/game.blood` lets a snake lie on them.
- `Wood.steer` turns him away from walls and trunks ahead, `Wood.hold` pushes him out of them, `Wood.sight` keeps the camera's view free.

What each biome answers stands in its row in `play/biomes.blood`; a new one is in `docs/worlds.md`, "To add a biome".

- Time is cut into small fixed steps inside the rules, so the frame rate hardly matters.
- What a move has to feel like is written as tests: "gliding sinks slowly", "he never stands still in the air", "a tap gives one whole beat", "he turns the way he is asked, and right is right".
- How a species is born is its own: `way` in its plug names its shaders in `creatures/<name>/moves/birth.blood`, how many particles there are and its call. `birth` in
  `play/birth.blood` keeps the time. The colour comes from the creature's own lightning, see `tint` and `dawn` in its plug. Its body shader needs the `BORN` part
  that Hoozap's has (`creatures/hoozap/look/shaders.blood`): it leaves out what is not there yet and lights the edge.
- Wishes are what the player wants, from -1 to 1 or 0 to 1. Touch, controller and keyboard all end up as the same wish. `play/controls.ts` reads them and lists every move for the controls menu; attack combos go into its `COMBOS`. All attacks share two buttons, and new ones become combinations of them (`DESIGN.md`, Fighting), never new keys. The game's screen explains no controls.

## Evolutions

A later form is a creature of its own, such as `creatures/hoovolt/`: it began as a copy of Hoozap's package, with its own name on every export, and
keeps the meaning of the seed, the joints and the materials. So bird 4821 is still recognised after it evolved. Its `build.sh` calls
`creatures/evolutions/alone.sh`, which makes the page of the form alone.

`creatures/evolutions/` holds how one form leads to the next, for every creature, and the page to watch it: play it, stop it, pull it to any moment.

- **Each step is one Blood file**, such as `hoovolt.blood`. From the seconds since it began, and nothing else, it writes a `Moment`: how both forms stand, how
  much of each is there, the camera, and 32 numbers for its own shaders. So it runs backward too, and can be tested moment by moment. `evolutions.blood` explains the format, in metres.
- **No creature knows that it evolves.** The page puts `wrap.blood` round its shaders. For that they need one `void main(){` each, `vP`, `vN`, `vRest`, `vKind`, `U` and the output `o`.
- **The page shows the steps of one line**, the one of `?step` or `?line`. The page of each creature leads to its own steps.
- **A new step** needs its Blood file with a number in `evolutions.blood`, a line in `STEPS` (`evolutions.ts`), its package in `build.sh` and how deep its soles are in `SOLES` (`form.ts`). A new line of creatures also needs its places in `PLACES`.
- **A line of creatures can be one package** that grows all its forms, so that nothing is copied. Then the later forms stand in `GROWN_FROM` (`form.ts`), and their folders hold no package, only a `build.sh` that calls `alone.sh NAME FOLDER PACKAGE`. The fire snake, the water dragon, the stone ram and the ice wolf do so, see [Puddrake](#puddrake-wavern-and-tsunagon).
- **The face grows up with the form.** The first has a child's face: large round eyes, wide pupils, lids wide open, a high arched brow. Each later one has smaller pupils, an upper lid that lies lower and slants down toward the beak, and a brow that is lower and straighter; the last also has smaller eyes for its head, a ridge over them and ears that stand up. Most of it is a few numbers in the eye and in `mask` of `look/shaders.blood`.
- **Each form stands 30 to 50% taller than the one before**, from the soles to the crown, without the ears, and the last one at most twice as tall as the first. A line of only two forms may take that in one step, as the ram does. `?step=all` shows all forms next to each other in true size.
- **What is hidden is not painted.** `form.ts` first notes how near the skin is, then draws the small feathers from their tips, the long ones and the skin. That saves a third or more of the paint and changes no picture. Keep that order.
- **Everything draws once before a step begins** (`warm` in `evolutions.ts`). A graphics card prepares a shader only at its first use, so the new form used to stop the picture for about a second just as he appeared.
- **In the game** each form is a row of numbers in `creatures/hoozap/moves/creature.blood`: its level, what it adds, the size of its body and where its feet are. Flight, steps, camera and fights ask there and know no form by name. `play/forms.ts` holds the names and what the player chose, `play/flock.ts` draws all forms, each loaded only when somebody near wears it, and `play/evolve.ts` plays the steps from here in the middle of the forest. The forest makes bright things shine, so it weakens their light.
- At most one flash, and brightness that rises softly: some people get ill from flicker. With reduced motion the page does not start by itself.

## Puddrake, Wavern and Tsunagon

The water dragon is one package, `creatures/puddrake/`, that grows all three forms. How it comes into the game stands under [Into the game](#into-the-game).

- **`shape/plan.blood` is one table of sizes per form.** Skin, fins, wings, horns and joints all follow from it, so a change to a form is a change of its numbers.
- **The three grow up in their faces.** `brow`, `smile`, the size of the eye and the length of the muzzle are numbers of the plan: Puddrake has round eyes and a wide smile, Wavern a first brow, Tsunagon small eyes under a heavy brow, a long muzzle, a mouth whose corners turn down (`smile` below 0) and four fangs that stay with the skull when the jaw opens (`Mesh.horns` in `shape/hard.blood`). The paint follows: the pupil narrows to a standing slit, and the scales go from smooth skin to armour (`rough` in `look/shaders.blood`).
- **The skin is painted as scales**, in `scales` in `look/shaders.blood`: each is dark at its root, light toward its free edge, has a worn rim and lies in the shadow of the one before it. It also leans the light (`lay`), so every scale breaks the shine, with no more triangles. Free edges point to the tail and the toes. Where the numbers of a place are stretched, at a hip, the scales fade instead of smearing. A place on the skin can be at most 2 skull sizes from the skull's middle, or its paint is cut off; a test holds that.
- **`shape/skin.blood` is a field**: every point of space knows how far it is from the body, and the net of the skin is found where that is 0. Limbs melt into the body without seams. Points beside the mouth are moved onto its two lips, or it would open in teeth.
- **`shape/streams.blood` is the water round Tsunagon.** The net only knows the middle line of each limb and its joints, so the water follows every move; the shader winds it round and lets it flow.
- **`rig/rig.blood` calculates its joints in Blood**, not in the shader, and gives the graphics card one turn and one shift for each. The top of the file lists the numbers of a pose.
- **`moves/` is a second package** that knows nothing of any biome: `travel.blood` is told the ground, the water and the wish (`Around`, `rules.Wish`) and says where the dragon is. `creature.blood` holds the `rules.Form` of each form. Wavern flies up to 25 m above whatever is below it.
- **Each attack is one file** in `moves/`: `drop_shot`, `wave_dash`, `ring_wave`, `tide_jet`, `whirlpool`, `tsunami`. `book.blood` lists what each costs, how far it reaches and from which level on it is known.
- **Wave Dash turns the dragon into water and throws it ahead** (Korbi, 31 December 2026: "catapult him forward (turning him into water) and work like the snakes"). In the game it is one of the dashes of `play/feet.blood` (`dash_of`), so it is steered, leads up and is paid for as the snakes' lunge is; `Limbs.flows` in `play/creatures/puddrake/game.blood` adds what only a dragon does: it goes on swimming as deep as it was, and on its wings the stick bends the way as an owl's jump. Joint 12 of a pose says how much of the body is water. The body's own shader (`MELT`) draws it out and paints it, and the stream round it is sheet 3 in `water.blood`.
- **Legs never hang still.** In the water Puddrake paddles and the large ones kick with their tail, in a leap the hind legs push off and all reach for the ground on the way down, and on the wings they sway (`Pose.set`; Korbi, 31 December 2026: "the legs should not act so frozen").
- **Tsunami needs a surface.** `Attack.start` is told what is around him and sets `Attack.fails`. From that alone follow the price, the pose (`tsunami_fails_pose`), the water that only wobbles, its bubbles or drops (`FAILS` in `water.blood`) and the sound `attack.fails`. The page shows both as moves of their own: `?move=tsunami-under-water` and `?move=tsunami-in-the-air`.
- **One page shows the moves of all three forms**; the form comes from its address.

## Coralray

The manta ray of Coralmere is one package, `creatures/coralray/`, made like the water dragon and with the same doors. It has one form. A later one would be another `Plan` in `shape/plan.blood` and another record in `moves/creature.blood`.

- **The body is one skin.** `shape/plan.blood` lists the ribs of a wing from the body to its tip: where each begins and ends, how thick and how high it is. `shape/skin.blood` puts its net closer together where the wings are thin.
- **Each wing has five joints in a row.** `rig/rig.blood` sends a wave through them, so the tip follows late. The top of that file lists the numbers of a pose.
- **`moves/travel.blood` knows three states**: water, air and land. In the water it keeps its depth. It can't stay in the air: spread wings only let it sink slowly for a while.
- **It shares attacks with the water dragon.** Drop Shot, Ring Wave and Whirlpool are called from `creatures/puddrake/moves/` with their numbers, rules and looks, only the gestures of the body are its own (`pose.blood`). For this both packages are members of `workspace.blood`. Whoever wants to share attacks calls `Attack.cast` with a `Caster` and an `Aim`, and keeps its own `Facts` for its own attacks.
- **Breach, Undertow and Skip Disc have a file each.** `surf.blood` draws them; what it needs to know from the rules is marked there as mirrored.
- **Its page of moves** draws the same sea as the dragon's (`creatures/puddrake/moves/water.ts`), then its own water over it (`surf.ts`), and plays the sounds of its attacks, those of the dragon among them.

## A creature that slithers

The fire snakes (`creatures/slizzle/`) are one package for all three forms, and `creatures/slizzle/moves/` is one package for how all three move and fight. Neither knows a biome or the game; how they come into it stands under [Into the game](#into-the-game).

- **`shape/build.blood` is one table of sizes per form**, from the length of the body to how far the mouth smiles. Slizzle smiles; Infernaconda has a wedge of a head, heavy brows, narrow eyes, a mouth that turns down and two fangs that always show.
- **Its scales are painted as the owl's feathers are** (`look/shaders.blood`): each a flat plate with its root deep in shade, one flank darker, a lighter keel and a worn copper rim. Hardly any gloss. The belly is horn, streaked and shaded plate by plate. The eyes lie deep between nearly black lids.
- **`creature.blood`** holds the `rules.Form` of each form: how fast it is, and that it cannot fly. `Body` beside it says what only a snake has: its length and how fast it turns.
- **The head goes where it is sent, the body follows the way it came.** `Snake` remembers its trail, and `came` turns that into the way behind the head. The rig bends the body along it, so it never slides sideways. The less it moves, the more it coils up.
- **What the land is like, it asks.** It gets a `rules.Spot` for any place: how high, what lies there how deep, and whether something solid is there. Into water it goes like everybody, see `fare.blood`.
- **Its dashes leave the ground.** `dash.blood` moves the snake along any dash, by the numbers in its facts. In the air every dash of whoever can't fly follows one rule (`Limbs.lunge` in `play/feet.blood`; Korbi, 1 January 2027: "All dashes should follow the same rules"): it goes on level where the stick points, or where he looks without it; the flap button leads steeply up, the dive button leads down, and whoever is that way is aimed at; from the ground it leaps at whoever is above it, or up where a wall, a shore or an edge leaves no room ahead, and otherwise stays on the ground. The caller says which with `Attack.leap`. While `Attack.carries` it moves the snake, then the snake falls. In the air the body follows like a rope (`Snake.fly`), and `Snake.pitch` turns the whole snake up or down.
- **Small walls.** `Around.of` tells how far the way is free and which face leads up next (`Face`). Faces up to `EASY` and, with strength left, up to `CLIMBS` belong to the way, and so do edges down to `DROPS`. `Limbs.snake_crawls` in `play/creatures/slizzle/game.blood` then goes `Up` along the face, `Over` its edge until there is room for the body, or `Down` (`Snake.rise`), so the body lies along the face. The trail knows heights, so others see the same.
- **The fire portal is a dash with a look of its own** (Korbi, 1 January 2027: "Portal should just be a dash animation"). It goes 25 metres by the same rule as every dash, and hurts nobody. One ring of fire stands before the snake, the other one a snake's length before the end of its way (`Attack.rings`). On its way it is drawn twice in the same place: what has not gone into the first ring yet, and what has come out of the second, each cut off at the plane of its ring (`Attack.plane`). In between nobody sees it, and its facts say so with `vanishes`.
- **`book.blood`** lists the attacks with what they cost, take and reach, and from which level they are known. Each attack is one file: when it hurts whom, the posture of the body, and the fires it lights.
- **Every fire is one line of 12 numbers** (`Light`), and `fire.blood` holds the one shader for all of them.
- **Its seven attacks share four sounds** (`sounds/fire.blood`). `heard_at` in `book.blood` says when each begins, and `CRIES` in `moves.ts` which one it is.
- **To show another move**, add its number to `show.blood` and a line to `LIST` in `moves.ts`.

## A creature that climbs

Joltlynx (`creatures/joltlynx/`) is in the game. Its `moves/` know no biome: `Around` tells them the ground, the free way and the nearest trunk.

- **Fur is skin, not hair.** The coat is painted on the skin in fine strokes. Only the ruff, the ear tufts and the locks at the tail are flat locks of triangles that lie close to the body, so nothing looks like loose strands.
- **`travel.blood`** has three ways to be: on the ground, in a leap, on a trunk. Running into a trunk grips it, a leap lets go of it. In a leap it can be steered only a little.
- **A paw that stands never slides.** The steps follow from the way the lynx has gone, not from time.
- **Shared attacks are taken, not copied.** `Strikes` in `attack.blood` holds the three of its own and one `Strikes` of Hoozap's moves for the rest; `Lynx.as_bird` hands the lynx over to it. `book.blood` lists all seven.
- **The ball of the Tail Orb outlives its attack** and lies in the world on its own (`Orb`). Whoever comes near sets it off.

## Magmole

The lava mole of Cinderscar (`creatures/magmole/`), base form only. In the game since 2 January 2027 as the plug `play/creatures/magmole/`; his look is **proposed**, until Korbi has seen him.

- **Everything is in metres**, he stands on 0 and looks along +z. The plates are found on the skin itself (`shape/plates.blood`), so they fit whatever the body becomes.
- **A pose is 28 numbers and four paws**, listed at the top of `rig/rig.blood`. A paw is a place, and the leg follows. Number 11 curls him up into a ball.
- **`moves/` is a second package**, as ignorant of the world as the snakes' one: `Near` says how the ground lies and how far the way is free. He is slow and can't fly.
- **Two attacks are the fire snakes' own.** Heat Wave and Eruption come from `slizzle_moves`, rules, fires and sounds alike. Only what his body does for them is in his package. Another creature can share an attack in the same way.
- **Burrow** asks `Mole.may_dig` how far he can go: under walls and under water, and he needs room to come out. Whoever wants to hurt him asks `Attack.gets_through` first: 0 under the ground, 0.15 in his Basalt Shell. While he is curled up his stamina must not come back, or he could stay in there for ever: the game has to see to that when he joins it.
- **Rock Toss and Quake can be shared** in the same way as the snakes' attacks. All cracks of a Quake arrive in the same moment, so nobody is hit twice.
- **His stones** (`rubble.blood`) are solid and drawn with the land: one line of 12 numbers makes up to 48 of them. His cracks are lines of the same kind, laid over the picture like the fires.

## Scorpyst and Scorpeak

The crystal scorpion (`creatures/scorpyst/`) is one package for both forms, in metres and on the height 0. In the game since 2 January 2027 as the plug `play/creatures/scorpyst/`, on the ground only; its look is **proposed**, until Korbi has seen it.

- **`shape/plan.blood` is one table of sizes per form.** Scorpeak is half as large again.
- **A pose is 36 numbers, and for each of eight feet how high the rock is there and how far the foot is drawn in to hold on at an edge**, listed at the top of `rig/rig.blood`. The legs make their steps by themselves: number 28 says how many rounds they have made, 29 to 31 how far one takes it.
- **It walks on any side of the rock** (`moves/crawler.blood`). It has no height but a place, a direction that is up for it, and one that is ahead. The world answers two questions for any point of space: `off`, how far the next rock is (below 0 inside it), and `wet`, whether water is there. A biome that only knows the height of its ground has to learn the first before Scorpyst can walk in it. Where the rock ends in the air it walks round the edge; without rock under it, it falls.
- **A page draws it in its own directions**: the camera is turned into them, and pose 20 to 22 tell its light which way is up in the world.
- **Prism Beam and Geode Burst belong together.** A burst leaves up to five crystals for 14 seconds (`garden.blood`). A beam finds its way through one or two of them, round corners, and takes more with each.
- **`Attack.touch` says who is where it hurts**, as long as he is there. Each is hurt once per attack: the caller remembers whom it hit until the next one begins.
- **Whoever wants to hurt it asks `Attack.gets_through` first.** Behind the shield of a Geode Guard it is hurt a fifth, and shots fly back.
- **Quake is Magmole's own**, rules, cracks and sound alike. It has to stand on the ground for it, but in the game its rock also strikes whoever flies. Because Magmole's moves are used by another package, their `bundle.blood` lies in `creatures/magmole/`: only a package that nobody needs may read files.
- **Rock Step is the ram's own**, his pillar and his sound. What is different (`moves/rock_step.blood`): the pillar is rock like any other, so Scorpyst can climb down its side while it stands. It outlives the next attack, so whoever moves Scorpyst always asks `Attack.off` instead of the world's own `off`. It needs the ground and room above it, and only one stands at a time.

## A creature that hides

Preysicle (`creatures/preysicle/`) is in the game since 2 January 2027 as the plug `play/creatures/preysicle/`. It has one form, and its `moves/` know no biome: `Around` tells them the ground and the free way.

- **Two materials.** Garnet is painted from noise in the space of the mesh, ice from flat facets, each with a tone of its own (`seed`). Every piece hangs on exactly one joint, as on an insect, so nothing stretches.
- **Clear is a number of the pose** (`rig[16]`, 0 to 1). The pixels are thinned out by alpha to coverage, so it needs no sorting; the eyes stay. `Mantis.veil` follows how still it stands, `hide` and `reveal` begin and end it. From `HIDDEN` on it counts as unseen, and Twin Scythes take 1.5 times as much.
- **The copy of the Decoy Step is the mantis drawn a second time**, with `surge` from 1.5 on as frosted ice in the pose it had. In the rules it is a `Copy` that lies in the world on its own.
- **A thrown scythe is missing on the arm** (`rig[17]`, `rig[18]`) until it is back.
- **Its legs reach for the ground** (`reach` in `rig/rig.blood`): the pose says where the feet are, and knees follow from that.
- **`Strikes.slows`** says how fast somebody still is on ground that a Frost Fan has frozen. The land has to ask for it.
- **All ice of its attacks is solid triangles** (`moves/frost.blood`), snow and glitter are laid over at the end.

## Pebbleat and Ramolith

The stone ram, two forms from one package (`creatures/pebbleat/`). In the game since 2 January 2027 as the plug `play/creatures/pebbleat/`; its look is **proposed**, until Korbi has seen it.

- **Its coat is stone, never hair.** `shape/plates.blood` spreads places evenly over the skin and grows a plate on each, whose edge follows the skin, so plates never cross. `shape/plan.blood` is the table of sizes for both forms.
- **A pose is 28 numbers and four hooves**, listed at the top of `rig/rig.blood`.
- **`moves/` is a second package**, as ignorant of the world as Magmole's: `Near` says how the ground lies. It climbs what rises no steeper than `STEEP`, 66 degrees, and jumps down where the ground ends.
- **Rock Toss and Quake are Magmole's**, borrowed by their numbers: `left` and `large` in his `Attack` say where on the body they begin and how large the stones are. Only the pose is the ram's.
- **Rock Step can be shared.** `step_height` follows only from the time. Whoever holds the world adds `Attack.lifts` to the height of the ground, for everybody, as long as the pillar stands, even if its owner has begun something else.
- **Canyon Charge** does from 45% to all of its damage, by how far it has run.
- **`Attack.touch` asks where a target was and where it is.** The charge hits whoever its horns pass, measured from where both really are, so somebody who runs toward it or away is hit once and never twice. It hits on slopes too.
- **An attack begins where the ram stands when it strikes**, not where the button was pressed, because out of a gallop it still slides on. While it falls it can't begin one.
- **Its rocks** (`rocks.blood`) are solid: the pillar, rings of slabs, boulders. Each is one line of 12 numbers, like the fires.

## Flurrup, Fenrime and Howlstice

The ice wolf (`creatures/flurrup/`) is built as the water dragon is: one package for all three forms, a table of sizes in `shape/plan.blood`, a skin that is found in a field, joints calculated in `rig/rig.blood`. It is not in the game yet.

- **Its fur is a coat of leaves** (`shape/coat.blood`): flat, folded shapes that overlap like tiles and follow the skin. No strands.
- **The mouth is a hole.** The skin is split along `Plan.mouth`; what stretches between the lips is left out by the shader, and tongue and fangs (`shape/eyes.blood`) lie behind it.
- **The shards round its body are joints** like any other, one each. `Plan.rings` says how many there are and where they circle; the numbers 19 to 22 and 25 of a pose spread them, turn them, send some of them away and make them a shield.
- **`moves/`** knows nothing of any biome. `creature.blood` holds the forms and `strikes.blood` what all its attacks share; whom an attack can hit is Hoozap's rule, and the records are those of `engine/rules`. `Around` is one `Spot` and how far the way ahead is free.
- **Each attack is one file**: `shard_volley`, `frost_lunge`, `frost_howl`, `glacier_bite`, `shard_ring`, `whiteout`. The ring and the snow stay round it while it does other things, so `Strikes` keeps them apart from the last attack.
- **What an attack leaves behind, others ask for**: `Strikes.slippery` for the ice on the ground, `slowed` for who was hit by the howl, `Strikes.guard` for the ring, `Strikes.hidden` for the snow.
- **All ice is one crystal.** `piece` in `frost.blood` says where each stands, how long it is and which way it points; a new attack of ice is one more rule there.

## Attacks

`attack.blood` holds the rules of one attack, next to the flight and as ignorant of the world. `strikes.blood` holds all attacks of one fighter, and turns two buttons into four attacks. `book.blood` is the book of all there are: number, type, level, cost, damage, reach and times. A player and a computer use it in the same way.

- **In what order.** `Attack.plan(kind, …)` finds a target or a way, `Attack.start` pays for it and begins, `Attack.step` lets time pass, and after each step the caller asks once for every other creature what it did to him: in the game `strike` in `play/beasts.blood`, which asks the four types below; on a creature's own pages still the `strike` of its own book. It says what was taken, how they are pushed and for how long they are stunned. What an attack costs, takes, how far it reaches and how long it can be seen coming stand in `facts` in `book.blood`.
- **Taking over and giving back.** While `Attack.holds`, which only the jump and the dive do, the caller lets `Attack.step` move him instead of `Bird.step`. It returns the seconds left over, and with them he flies on. An attack writes the place and the flight of `Bird`, never the springs of `Pose`. What the body does for an attack is laid on top by `Pose.act` in `gesture.blood`.
- **A new attack** gets the next number in `book.blood` and a file of its own with its facts, rules, pose, light and tests, such as `static_feather.blood`. Then it needs an arm in `Attack.plan` and `show` (`attack.blood`, `bolt.blood`; and in `strike` there for its own page, until the pages ask the four types as well), in `Pose.act` (`gesture.blood`) and in `bolt_shader`, its draw calls and its sound (`CRIES`) in `bolt.ts`, a line in `LIST` in `moves.ts` and in `moves` in `play/creatures/hoozap/plug.ts`. Its element is `element` in its `Facts`, storm if nothing is said; whatever it takes from somebody goes through `Attack.takes`, which asks `meets` in `elements.blood` how strong the one element is against the other. A creature's own element is `Fighter.element`. A new element is one line in `element`, and `ELEMENTS` one more. All attacks are one program on the graphics card, so names in GLSL carry the attack's name, and each has its own ten kinds.
- **The same result everywhere.** Places follow from the time since the attack began, a hit is searched along the whole way of a step, damage is a whole number, and the dice are a hash of the attack's number and the target's. A test runs each fight at 20, 30, 60 and 144 frames a second.
- **The shield is not part of its attack.** The attack only raises it; it then belongs to the `Fighter` (`Shield` in `static_shield.blood`), so it stands whatever else he does. Wherever a hit is taken, `Shield.meet` splits it into what is left for him and what goes back.
- **Aiming.** The jump aims at whoever is near the way he is steered, the others at the closest one in front of him, friends included. The chance to hit falls with the distance, with how fast the target crosses, and with how well it evades. A miss goes past the target, so it is seen. The dice only say where an attack goes. A jump, a dive, a lunge, a burst and fire where it lands also hurt others they reach, without dice; feathers, lightning from above and a ball on its way only the one they are meant for. What is drawn and what hits have to be the same: `Limbs.keep_aim` in `play/limbs.blood` lets a snake's fire go along with its target, and `wave` in `play/creatures/puddrake/game.blood` a dragon's water. `play/sight_tests.blood` lets them fight and measures how close each attack was drawn to the other one's body. A new family gets its forms into `MEET`, its attacks into the lists there, and its lights into `seen_gap`.
- **The way.** `Attack.plan` gives several ways, `Wood.room` in `play/land.blood` says how far each is free, `best` picks one. What stands in the way stops the feathers; lightning comes from above.
- **The look.** `burst` in `look/shaders.blood` takes the body apart; at 0 every pixel is as before. `bolt.blood` draws what is outside the body, `bolt.ts` hands it over: `Attack.show` writes one attack, and any number of them can be drawn. In the forest `level` keeps it from bleeding into a white blot.
- **To try it:** `?move=thunder-jump`, `feather-volley`, `storm-burst`, `lightning-strike`, `static-feather`, `storm-dive`, `static-shield` or `chain-lightning` on the page of moves, and `?practise` in the game, where crystals to hit grow ahead of him (`target.blood`). `?level=30` opens all attacks in a preview, see `README.md`.

What Korbi decided about Hoozap: flying comes first. No hovering, "not a colibri". Flapping costs some stamina. Gliding sinks slowly and rises with the wind. Gliding close to the ground lands; there he walks, runs and jumps back into the air.

**Stamina follows one set of rules for everybody** (Korbi, 31 December 2026: "All creatures must share the same mechanics there and follow a set of rules"). An attack costs its `cost`, a move its price, both as a part of all he has (`/ b.reserve`). Everything he pays goes through `Bird.spend`, and in the game it comes back only through `Bird.recover` in `creatures/hoozap/moves/flight.blood`: after 0.7 seconds in which he has spent none, as much a second as his points say, and half as much again while he stands still on the ground. With none left he is `worn` until a fifth is back. A hit gives back half of what the attack cost. **A new line never changes `stamina` itself: it calls `b.spend(price)` for what a move costs and `b.recover(dt)` (or `b.breathe(dt)`) wherever it rests.** The test "nobody can attack without end" in `play/fight_tests.blood` presses every attack of every book for two minutes and fails when more is paid than comes back.

A move he has no stamina for calls `Bird.fail`. From that alone follow the failing pose, the stamina drop turning red (`Rings.deny`) and the sound `hoozap.tired`, so a new move only has to call it.

**No attack has a rule of its own for hitting. Every attack is one of four types, set by numbers** (Korbi, 31 December 2026 and 1 January 2027). `Facts.place` says which, the other numbers of `Facts` in `engine/rules/attack.blood` say how, and `deal` in `play/types.blood` is the only place in the game that decides whom an attack hurts (the pages of a single creature still run its own book, where the Tail Orb waits as a mine and the owl's attacks have their old rules):

| Type | What it does | Its numbers |
|---|---|---|
| shot | flies to whom it is aimed at and follows him as far as it reaches; each part hits or goes past by its lot; hurts nobody else | `fast`, `parts`, `gap`, `together`, `push`, `stun` |
| dash | takes its owner along a way and hits everybody it passes, each once; one that `vanishes` takes him out of the world meanwhile, so that nothing hits him and no edge or water on the way makes him fall | `fast`, `wide`, `arc`, `skims`, `push`, `stun`, `vanishes` |
| burst | spreads from its owner (or from where it is `thrown`) as a ball and hits everybody its edge reaches, each once; in parts it hurts whoever is inside when one comes | `wide`, `fast`, `parts`, `gap`, `push`, `stun` |
| blow | strikes the place where whom it is aimed at stands, and everybody within `wide`; one with `fast` travels there and takes along whom its front passes; one with `jumps` goes on to others near him | `wide`, `fast`, `tall`, `parts`, `gap`, `jumps`, `share`, `push`, `stun` |

**Every area is round on all sides** (Korbi, 2 January 2027: "make all area attacks hit in a circle (general rule) so they are usable when flying"): a burst, and a blow that stays in its place, reach `wide` metres from their middle, above and below as far as to the sides. Only a wave that rolls, the Tsunami, has a height (`tall`). `play/rounds.blood` draws the ball for every burst and for blows that stay in their place and reach 5 m or more, so a new attack gets it by itself; only the owls' Storm Burst draws its own. What an attack leaves on the ground asks `lies_under` in `play/land.blood` how high it lies, so that it hangs in the air where its owner flies.

The lot only says where an attack goes: one that misses is sent beside its target (`struck_at`), and what is drawn asks the same functions (`lands`, `struck_at`, `spread`) for when and where, so that what looks like a hit is one. **Every number has a least and a most**, in `limits` in `engine/rules/attack.blood`; change a bound there and it holds for all. The test "every attack in the game keeps to the limits of its type" in `play/fight_tests.blood` fails for an attack outside them. So a new attack is a line of facts, a pose and what is seen of it. What the attacks gave up for this is in the pull request that brought it (1 January 2027).

An attack that hits nobody needs nothing from you but the head: `strike` and `misses` in `play/beasts.blood` notice it for every line, and `Bird.shakes` goes from -1 to 1 and back while he shakes his head. **The pose of a new line adds it to the turn of the head** (owl: `pose.blood`, all on four legs: `play/limbs.blood`, snake: `play/creatures/slizzle/game.blood`).

## Tests every creature needs

`hoozap_tests.blood` has them to copy:

- every vertex is finite, of a known material, and has a direction to be lit by
- every index names a vertex
- the skin lies on the masses, faces outward, and is the same on both sides
- a seed grows the same creature twice, and another seed one that differs a little
- the odds of the rare looks match their table, and a few pinned seeds keep their features
- a buffer that is too small is refused
- every shader exists

## Traps

- The height of the ground does not find every wall: cliffs bulge out below their edge. Ask whether the place itself is rock, and test with long flights, not single spots.
- The forest grades its colours at the end, while the creature's paint is chosen for the screen. In a biome the uniform `scene` makes the creature's shader undo that grade. Compare his colours there with his own page.

- `pow` of a negative number is undefined in a shader, even squared. Most graphics cards forgive it, some turn it into flat grey or black patches, and only now and then. Square with `sq`.
- A helper written for the right side gets a negative `x` on the left. Use `x.abs()`.
- A feather too close to a joint stretches when it turns. Give the whole piece one value of `pull`.
- Feathers grow through feet and claws unless the coat asks where they are.
- A finer version of the same feathers on the head was not what "finer" meant. Look at the picture again before you change a scale.
