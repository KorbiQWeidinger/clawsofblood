# Worlds

How a biome is made, using Voltwood as the example. The steps to follow are in the skill `build-biome`.

Another biome, **Cinderscar** (working name), stands in `biomes/cinderscar/` with its own package, pages and assets. Its rules are in `land_tests.blood`:
- The land is one endless field of six-sided basalt columns, so ground, walls and collisions all ask the same `column`.
- Firm ground hangs together on foot, and lava is narrower than 25 m somewhere near every place on it, so a fire portal of that length crosses it.
- Lava lies in beds of higher stone and leaves them only over an edge, down into a river.
- Every river lies in a valley: the land comes down to it one terrace after the other, each 14 to 26 m deep, so that lava is seen from the steps above it. A flat plain hid it in trenches. Stairs take up some of the walls, or the terraces would not hang together on foot.
- A den's way out is level: it is looked at on its own, because a wall can pass between the places where a thing's footing is tested.

## Folders

    biomes/kit/               the maths all biomes share: vectors, `hash` and `rnd`, dice, noise
                              and what sibling biomes share: mesh, parts of trees, stones, camera (`…28`, `…24`)
    biomes/voltwood/          one Blood package and the page of the endless forest
      land.blood              where land is, how high, and where water runs
      cliff.blood             the rock between the heights
      place.blood             what large things stand where
      niche.blood             what small things grow where, as one table
      tree, wood, plants      the shapes
      carve.blood             lays triangles, and finds creases, edges and moss from the shape
      forest.blood, tile      cuts the world into squares for near and far
      shaders.blood           paints it; holds the one wind
      gallery.blood           each thing alone, in numbered versions
      voltwood_tests.blood    the rules of the world
      host.ts                 draws it, also for the game and the page of parts
      inspiration.png         the picture Korbi approved
    biomes/voltwood/parts/    its part of the page that shows one asset, and the live tiles of the index
      pieces.ts               has one version made and says where it stands
      stage.ts                tells the shared page about it: names, sizes, from where it is seen, how it is drawn
      tiles.ts                the live tiles
    biomes/parts/             that page for all biomes: its buttons, touches, keys and camera (assets.ts), page.html and how it is built (page.sh)
    biomes/voltwood/island/   one small island, to look at things closely

A new biome gets the same folders, and its `package.blood` names `border`, `kit` and `rules` in `deps`. It calls the shared maths by its name, `kit.noise3(…)`, and copies none of it. Its addresses are lines in `site/pages.txt`:

    assets/biomes/y | biome | Y | A sentence or two about it. | | 2 | Its kind | the asset that stands for it, such as island:4
    assets/biomes/y/3d | biomes/y | Y in 3D | What it shows. |
    assets/biomes/y/parts | biomes/y/parts | One asset | What it shows. |

How the index shows it and what else it needs: `docs/menus.md`, "The index".

## The world is a function

Everything follows from a place and one number for the whole world (`WORLD`). Any piece can be made at any time, in any order, at any detail, and comes out the same. Nothing is stored, and nothing may depend on what was made before.

- Randomness comes from `kit.hash(i, j, purpose)` and `kit.rnd` with the place on a grid. Never from a sequence that runs across squares.
- A square asks beyond its edge for whatever reaches into it: trees, water, walls.
- Squares near the camera are fine, far ones coarse, and each level is twice as wide. They are carved in workers.

## Rules before looks

The world obeys rules, and the rules are tests. They run over a fixed list of places (`PLACES`) plus many random ones (`spread`), close to the start and tens of kilometres away. A picture shows one place; a rule holds everywhere.

| Rule | Where it lives |
|---|---|
| Water runs down: spring, pool, stream, lip, fall, then the next pool or the mist. It is closed in by ground. | `Brook`, `top` |
| Cliffs and ground are one closed skin. | `cliff.blood` |
| Around the start the land is nearly one piece. From 300 m out it breaks up into islands: about a third of the world is open mist, a bridge only spans a narrow gap, and a cliff with no island below it ends inside the mist. | `open`, `inside`, test |
| Rock is at least about a metre wide, and never thinner at its foot than above. | `cliff.blood`, test |
| Large things stand on firm, dry, level ground, with rock under all of their roots. | `footing`, `seated` |
| Far out a tree whose place would lie in the mist looks for rock close by, so few islands stay bare. One elder in six is a giant, seen from far away. | `props_in` |
| A branch starts inside its parent and is thinner than it. | `joints`, `wrap_on` |
| Each plant grows where it has a reason: crystals at a rock wall, bellflowers at a fall, reeds at water, vines at an edge, ferns and mushrooms by a tree. | `niches` |
| On open ground ferns and mushrooms grow only as colonies: close together inside, the largest in the middle, and the hearts of two colonies at least 5.5 m apart. | `kinds`, `colony` |
| The ground is neither crowded nor bare: 55 to 78% has nothing growing within two metres. Korbi found more than that too empty. | test |
| Hanging plants have roots. | `plants.blood` |
| A shape keeps its outline at every distance. | test |
| There is always a floor: deep in the mist lies one, and the cliffs go on below it. It is drawn and walked on by the same numbers. | `depths.blood` |
| The camera and the creature stop exactly at the rock that is drawn. | `shore`, used by `within` and `floor_under` |
| One wind moves everything. | `wind` in the shaders |

A new rule gets its test first. When Korbi finds something wrong, ask which rule would have prevented it, and write that one.

## What a creature needs from a biome

- **Ground:** the height of the ground at or below a place (`voltwood_floor`).
- **Rock:** whether a place is inside rock (`voltwood_within`).
- **Air:** the wind at a place, the same one that moves the leaves.
- **A push:** wing beats and later blows push the air at a place, and leaves answer (`voltwood.push` on the page).

A new biome answers five questions, in metres, always the same for the same place: `spot(x, y, z)` with a `Spot` from `engine/rules/near.blood` (height and tilt of the highest ground below y, and what lies on it how deep: firm, water or lava), `within(x, y, z)`, `air(x, y, z, t)`, `props(x, z, size)` for what can be bumped into, and `homes(x, z, size)` for where creatures live.

A biome never knows which creature is in it. `play/land.blood` puts the two together, see `docs/creatures.md`. It also repeats two things from the biome: how thick each trunk and crystal is at a height, and the wind. Change them there as well when you change them here.

## The one world

In the game the biomes lie beside each other, and one flies from one to the next without waiting. A page that shows a biome alone knows nothing of this.

- **`biomes/border/` says which biome lies where**, how far a place is inside it (`within`), and the common ground at a border (`ground`). The world is cut into fields of about 1300 m, each of one biome, with ragged borders. Around the start lies Voltwood. The same place gives the same answer to everybody.
- **`OPEN` is false in the repository.** `biomes/world.sh` copies the code to `build/world/` with `OPEN` true; `play/build.sh` builds the game from there. So the pages of single biomes stay as they are.
- **The common ground is low country of its own** (`border.ground`): knolls of up to seven metres, a few hundred metres apart, with flat ground between. No hill in it is narrower than 80 m, because far squares are coarse and both sides must draw the same hill. The line between two biomes has bays about every 240 m (`WAVES`). Around the start `border.within` only answers "far"; whoever needs the true distance there asks `border.measured`.
- **Toward a border every biome goes over to the common ground by itself.** `border.own` is 1 from 150 m inside and 0 for the last 12 m: heights go over to `border.ground`, and water, lava and chasms end. `border.stands` thins out what stands there. Each biome has one place in its code for each of both.
- **The ground is cut at the line for each pixel**, and near it both sides paint the same moss, sand, ash, black sand, snow or red stone. What each biome brings into all this is one row in `border/looks.blood`. The shaders are in `border/shaders.blood`: `mixed` for what is painted, `apart` for skies and grading. In a biome's own shaders everything for the one world stands inside `#ifdef OPEN`.
- **Light, sky and haze follow the camera, not the ground**: they go over within 150 m on either side, in the brightness of Voltwood. So do the sounds.
- **At the horizon everything sinks into one haze** (`bEnd` in `border/shaders.blood`): land and water of every biome fade into it, and every sky goes over to it (`bEnds`). If a sky ends in a colour of its own there, it seems to hang over the land in a band. The mountains and table lands painted on a sky rise out of the same haze.
- **There is one sun or moon in the sky.** Within 150 m of a border the light comes from a direction mixed from both biomes (`B[27]`), and every sky that has a disc paints it there (`disc` and `ends` in `border/shaders.blood`), so the moon of one becomes the sun of the other instead of both standing side by side. Glows and lit clouds that a biome paints once stay at its own sun, and Rimefall has no disc.
- **`biomes/lands.ts` draws.** Voltwood's `host.ts` owns the picture. The other biomes are guests: their `host.ts` or `draw.ts` gets a `host` and gives back `prepare` (pictures of its own: the sun's shadows, the northern lights), `solid`, `sky`, `clear` (what one sees through without a copy of the picture), `smoke`, `over`, `glow`, `hear` and `stop`. A guest is loaded 700 m before its border and sent away beyond 780 m; if it cannot be had, it is tried again after 5 s. It comes out of the haze: within the last part of the 560 m up to which it is drawn it fades into the haze of the biome one is in (`bAir`).
- **The game asks each biome** for `spot(x, z)` (the ground and its kind: firm, water, lava, snow or ice, see `engine/rules/form.blood`; creatures move by that kind and the heat alone, so a biome never needs rules of its own for them), `HEAT` (cold, mild or hot), `SUMMIT`, `rising` and `pillars_in` (what nobody flies through). `play/biomes.blood` has one row for each biome with these answers, and `play/land.blood` asks it. Everybody can go into water and lava, and how he fares there follows from his element, see `docs/creatures.md`. Bridges and floating rocks hang over other ground, so they are not in `spot`: `play/land.blood` keeps those of Echospire near him in `Wood.above`, one square of 32 m per step, and one lands and walks on them.
- **Its tests** are in `play/world_tests.blood`; `check.sh` runs them in the copy.

### To add a biome

Besides its own folder `biomes/<name>/`, whose `package.blood` has `border`, `kit` and `rules` in `deps`, these are ALL the places, and each is one row or one line:

1. `workspace.blood`: its folder in `members`.
2. `biomes/border/border.blood`: its number, the next one, and its name at the end of `ALL`. The name is that of the folder in capitals: the build of the game and `check.sh` read this list.
3. `biomes/border/looks.blood`: its row in `LOOKS`, with how bright it paints, its light, its sky, its air, its horizon and its soil along a border. The top of the file says how the functions in it are named. The shaders are put together from these rows.
4. `play/package.blood`: its package in `deps`.
5. `play/biomes.blood`: its row in `land_of` with what the game asks it (ground, `SUMMIT`, `HEAT`, pillars, rising air; what hangs over the ground, columns of air and a place on the title only if it has them), and a function that says who lives there.
6. `biomes/lands.ts`: its line in `LANDS`, with how its `host.ts` or `draw.ts` is called, and what is heard there. A new sound of its own goes into `lasting` in `sounds/sound.ts`.
7. `biomes/sums.js`: its line in `BIOMES`.
8. `site/pages.txt`: its three lines, see "Folders".

Whoever forgets one is told: the compiler misses 1 and 4, the tests "every biome has its look" and "every biome of the world has a complete row in the one list" miss 3 and 5, and `lands` in `check.sh` misses 6, 7 and 8. What nobody is told: a row in 5 that leaves out its heat, its pillars or its rising air is a mild biome with nothing in the way and still air, and the `/3d` and `/parts` lines of 8 are not looked for.

A new entry in `ALL` also changes **which biome lies where**, for everybody. So two numbers have to follow: `VERSION` in `net/words.blood`, which nothing checks, and `PINNED` in `play/world_tests.blood`, whose test prints the new ones. About ten tests of the one world look at places that were picked on today's map (a bridge at -1100, 0) and need new places then.

`biomes/sixth.sh` proves the list: it copies the code, adds a copy of Coralmere with exactly these lines, and builds and tests the game with six biomes, in about two minutes. The shaders have room for seven; an eighth needs more of `B`, see `world` in `border/shaders.blood`.

Voltwood is the exception. Its islands hang over each other, so `play/land.blood` and whatever moves on the ground ask it themselves, and its `host.ts` owns the picture. The top of `play/biomes.blood` says so. What hangs over the ground has the type `echospire.Above`, because only Echospire has such things: a second biome with bridges has to make that type a common one first.

## Shapes

- Few, large, painted triangles. `carve.blood` finds worn edges, creases and moss from the shape itself.
- Trunks swell into roots, and each tree and stone brings its own heap of soil and moss, so nothing looks set down.
- Trees and stones are shared shapes, drawn many times with another turn and size.
- **A tree is a short recipe over shared parts.** Limbs, bark, roots and cushions of leaves for the trees of Cinderscar and Echospire are in `biomes/kit/limb28.blood`, those of Coralmere and Rimefall in `biomes/kit/skin24.blood`; each tree brings its own numbers and colours in its biome. What differs only by a number is passed in, what differs in its formula stays with the biome. Names end in 28 or 24 after the bytes of a corner in that pair of biomes. A biome can't add methods to the shared types, because two biomes with the same one would clash, so its own parts are functions.
- **Four forms for the distance.** Leaving something out must use up the same random numbers as drawing it (save and restore `c.state`), or the outline changes. One form fades into the next over half a second.
- Each thing is also in `gallery.blood`: one line in `ASSETS` and one arm in `grow`. The index then shows it with a tile and an entry, and the page of parts in numbered versions, made by the same code as in the forest.

## Moving code without changing a shape

The same number always gives the same thing, so "fern 4821" stays that fern when its code moves into a shared place. `biomes/sums.js` proves it:

    ./build.sh && node biomes/sums.js > /tmp/before.txt
    # move the code
    ./build.sh && node biomes/sums.js > /tmp/after.txt && cmp /tmp/before.txt /tmp/after.txt

It prints a checksum for every shader, for every asset of the index at its listed numbers and twenty more at every distance, for Voltwood's islands square by square, for where things stand around some places, and for squares of land near and far at every level of detail. Each biome is asked alone and in the one world, there also in the middle of one of its fields. That gives about 16,000 lines in seven minutes, or one biome when it is named. They are the bytes the graphics card gets. The order in which a shape asks for random numbers and adds its floats must stay as it was, or the sums differ. Nothing runs it by itself, because a look that is changed on purpose changes the sums.

It does not look at what the game asks a biome (floor, rock, air, homes), at the numbers a picture is drawn with, at the grain, or at mist, spray and other particles. Their rules are tests, and "the one world: every biome answers the game as it did before" in `play/world_tests.blood` pins what the game is told of ground, rock, air, pillars and homes at some hundred places. Whoever moves such code adds its door here first.

## Look

- Water needs depth, movement and a shore. Flat water was the first thing Korbi called lifeless.
- Cliffs break along straight cracks. Korbi found the first ones too round.
- Mist hides where the world ends, and separates near from far.
- Particles are for mist, spray, sparks and lightning only.
- **Dark first, then a few lights.** The forest is nearly black-blue, lit by the moon from one side; trunks and unlit cliffs are silhouettes. Gold and blue light are rare, so that the hollow, the lightning and the runes own the picture. When everything glows, nothing does.
- A crown is lit as one mass: its leaves take their light from the crown's shape, and carry gold only at their tips, most on the side of the moon.
- What glows lights the ground it stands on: each colony of mushrooms or ferns lays a pool of its colour (`Tile.glow`).
- Two independent reviews of the look, with what is still open (broken rims of the islands, roots, thicker trunks), are in the project files under `voltwood-graphics/`.

## Traps

- **A rule that switches between neighbouring places tears the ground.** Removing thin rock place by place left pillars and floating slabs. Let it change smoothly, or decide on one grid that everybody shares.
- **Tightening one rule empties another.** Strict footing cut the great trees to a fifth, until each tree searched for a good spot. Count what is left after every new rule.
- A pattern fed with a coordinate wrapped from zero breaks along x = 0 and z = 0, right through the start. Use `centred` or `f64`.
- What takes longer than a millisecond or two belongs in a worker. One late picture can make a phone settle at 30 fps, and then only a deep cut in resolution for a second brings 60 back; see `judge` in `host.ts`. `#log` behind the biome's address shows the last minutes on that device.
- Values a shader hands over `flat` make the browser on Apple devices rewrite the corners of every piece, unless `WEBGL_provoking_vertex` says that the first corner decides. Many pieces overflow its memory for that, and then every picture pays: 11 to 40 ms instead of 2 on an M4. So keep that extension on, and turn the corners of each triangle by one, as `settle` in `host.ts` does.
- If the camera's rock differs from the drawn rock, there are invisible walls.
- Draw calls slow the phone down like triangles do. Shapes share a few large blocks of memory, and one call draws many.
- Several pages load the same module. After a change, look at all of them.

## Coralmere

The second biome, the home of the water dragon: `biomes/coralmere/`. Its picture is `inspiration.png`, picked by Korbi on 30 December 2026. It is a package of its own and takes nothing from Voltwood but the maths they share in `biomes/kit/`. What it has in common with Rimefall is there too, in the files and under the names that end in 24, after the 24 bytes of a corner: the mesh (`mesh24`), limbs, roots, twigs and tufts (`skin24`), things that stand and how a boulder breaks (`stand24`), the camera and the grain (`sky24`). A tree is a recipe over them with its own numbers and colours. A biome can't add methods to these types, because two biomes with the same one would clash, so its own parts are functions: `pad(mut m, …)`.

| Rule | Where it lives |
|---|---|
| The sea stands at height 0, the ground has one height everywhere, and what stands over open space is a thing, not ground. | `land.blood` |
| Four ways over the sand lead away from the start, and most islands are linked. They are dry, never steep, and nothing solid stands on them, so that somebody who can't swim gets around. | `bar`, `groves`, tests |
| A pool is closed in by its rim, because rims follow lines of equal height. Water runs over it only as a fall. | `Rise.cut`, test |
| A tree gets dry ground around it, between the ways. | `groves` |
| Corals need rock, water and light; sponges live deeper; sea fans stand at the edge of blue holes; antler coral also grows where a pool splashes. | `wants`, test |
| Everything of the reef grows in shared thickets, all kinds together, with bare sand between. | `colony` |
| Shore coral lives above the water, on the rock of the islands and never on the ways; kelp stands where the water is deeper than it is long. | `wants`, test |
| 60 to 95% of the ground has nothing standing on it. | test |
| A thing keeps its outline over distance. | test |

What a creature can ask: `coralmere_floor`, `_water`, `_depth`, `_within`, `_rising`, `_homes` (the empty shells) and `_stands`, all in `root.blood`. Rocks and trunks are tested with the function that also shapes them (`inside`).

How it is drawn (`host.ts`): solid things and the sky first, then a copy of that picture. The water looks at the copy to bend and mirror it, so there is no second drawing of the world. Under water the same surface is drawn from below, and light sinks into blue in `through`. The page of the endless sea (`world.ts`), the page of one asset and the tiles all call the same `Coralmere(canvas, …)`; nothing in it knows the page. One thing alone, or one island cut out of the sea, is a `Scene`.

- A sheet of water has no thickness: when the camera is within 22 cm of it, it is moved above or below.
- Shares of land and sea are tested. After a change to `land.blood` that makes one island steeper, the ways are the first test to fail.

## Rimefall

The biome of the type Frost: `biomes/rimefall/`, number 4. Its picture is `inspiration.png`, which Korbi said yes to on 31 December 2026. It is a package of its own; the way it is drawn and its pages began as copies of Coralmere's, and the parts of its shapes are shared with it, see there.

| Rule | Where it lives |
|---|---|
| The sea stands at height 0 and the ice at 0.28. The ground has one height everywhere; what stands over open space is a thing, not ground. | `land.blood` |
| Each mass of land is the cell around one point, and the fjords run along the lines between the cells, so they all hang together. | `Land.shore` |
| More than two thirds of all land and ice around a place can be walked in one piece. Every mass of land has a side where snow climbs slowly. | `lie`, test |
| The plates of ice are drawn, stood on and cracked by the same lines. Where a plate is missing the water is open. | `plate`, `Land.ice`, `floe`, test |
| A frozen fall hangs only where a cliff is steep and high and not yet lowered toward another biome, and its foot stands in the ice. | `Land.falls`, `curtain`, test |
| A ring of old stones, the home of creatures, stands on level snow with its gate toward the water. Its slab lies free, every stone stands in the ground, and whoever flies past meets stone where stone is. Its signs are made up, never real runes. | `Land.shelters`, `ring_of`, tests |
| Crystals grow where rock breaks through the snow and along the water. Boulders lie by the shore. Trees keep out of the wind. | `wants`, `large_in` |
| A thing keeps its outline over distance. | test |

What a creature can ask, all in `root.blood`: `rimefall_spot` (the shared record of every biome), `_floor`, `_within`, `_air`, `_homes` (the middles of the rings of stones) and `_stands`. Ice carries like firm ground.

How it is drawn (`host.ts`): solid things and the plates of ice, the sky, then a copy of that picture. The open water and the ice look at the copy to mirror it; the ice adds only its mirror in a pass of its own. Then come mist, snowflakes and the glow. The northern lights are painted onto a small picture of their own every third frame (`LIGHTS` in `shaders.blood`), which the sky, the ice and the water look up.

- Patterns in the shaders repeat after 2048 metres, so every pattern of the ground needs a frequency that is a multiple of 1/2048. Otherwise a line runs through the snow.
- The piece of land on the page of a frozen fall is closed at its edge by a wall of its own (`rim` in `host.ts`).

## Echospire

The canyons of the stone creatures: `biomes/echospire/`. Its picture is `inspiration.png`; Korbi said yes to it on 31 December 2026. It has its own package, pages and assets.

| Rule | Where it lives |
|---|---|
| The land is one height for every place, cut from tables of stone. Every wall follows the same row of steps (`RIVER`, `BUTTE`), so one layer of stone runs through the whole land at one height. | `land.blood` |
| One can walk from the rivers up to the high country: dry side canyons climb gently, and what is level hangs together. | `canyon_at`, test |
| A bridge rests on the wall itself at both ends, and there is room below it. | `spans.blood`, test |
| Geodes and shelters keep a free way out. | `place.blood` |
| Water leaves a wall only where it comes down in a river. | `Spring`, test |
| Rocks float only above large crystals, touch nothing, and can be stood on. The air rises in the light below them. | `place.blood`, tests |
| What is drawn is what one stands on. | test |

What the game can ask: `echospire_spot`, `_floor`, `_within`, `_air`, `_props` and `_homes`, all in `root.blood`. `floor` and `within` are asked every frame, so they look only at what can reach that place. Measure them again after a change.

How it is drawn (`draw.ts`): the sun takes its own picture of the land close by and takes it anew only when the camera has gone some way. Further out the light comes from what the land knows about itself. There is one function for each part of a picture.

- Far squares cut the walls at fewer steps (`RIVER_FAR`, `BUTTE_FAR`). Both lists must hold the first and the last step, or a hole opens.
- The layers dip and change their tint from region to region (`region` in `shaders.blood`). The shape of the walls does not: its steps stay at one height.
- Slopes take their light from the grid of the land (`Lean` in `tile.blood`), walls from their own faces. With one normal for each triangle, slopes looked like panes of glass.
- The camera's place wraps every 4096 m. How often a picture repeats per metre, sideways, must be a whole number divided by 4096, or it jumps there.
- The cracks of a wall are read only where they can be seen (`clear` and `worn`). Keep these two checks, they save most of the cost.
- Only front faces are drawn. A tube woven the wrong way round shows its far inside and still looks like stone, as the bridges once did. A test looks after them.
- Where the sun only grazes a wall, small bumps make hard dark patches. That is why the fine relief counts less there.
- A test place can lie inside a table of stone. Ask `echospire_floor` first and look from above it.
