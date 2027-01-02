# Menus and buttons

One look for the game and every page, chosen by Korbi on 30 December 2026: thin tinted glass over the living world, in the colours of your creature. Modern and see-through, not a fantasy frame.

`site/look.css` draws it, `engine/look.ts` gives it its colours and moves the selection. Every page loads both, before its own scripts: `../../look.css` and `../../look.js`. `build.sh` corrects the depth.

## Rules

- **Never a screenshot** (Korbi, 30 December 2026: "in the pages never use screenshots, always render something real"). What a page shows of a creature, a plant or a place is drawn live by its own code. Where that is not built yet there is only the name. The approved concept picture under "Compare" is the one exception, because it is what the real thing is held against.
- **Minimal** (Korbi, 30 December 2026). A menu holds only what Korbi asked for: no second way to do the same, no explaining sentence, no row that cannot be pressed. Something new needs Korbi's word first.
- **Nothing on the screen explains the controls, except the cards of the attacks** (Korbi, 2 January 2027). Everything else stands in the menu, only for the device last used. The sticks and buttons of a touch screen are controls themselves, see "The touch controls".
- **Press everything yourself before showing it**: every button of every page, at its place on the screen, with mouse, touch, keys and controller. Asking the page to click a button proves nothing. Once an invisible box lay over the buttons and only a real press showed it.
- **The world stays visible and sharp.** A pane is a tint of 50 %, the world behind a menu gets a veil of 50 %. **No `backdrop-filter`**: blurring a moving picture costs the phone its frames.
- **One thing glows**: the selection, with a thin edge in the accent colour. It glides from button to button. Pressed is the solid accent.
- **Colours follow the creature.** Never write a colour into a page; use `--ink`, `--soft`, `--accent`, `--deep`. Only stamina (green), level (yellow) and health (red) keep theirs, a little see-through like everything else.
- **Text stays readable over anything.** `Look.reads(traits)` gives the weakest contrast with pure white behind the glass. It must not fall below 4.3; check it after changing `--veil`, `--pane` or the theme.
- **Touch, mouse, keys and controller do everything**, in both directions of the screen. On a wide screen the panel stands beside the creature, on a tall one below it.
- Font: Geist, in `site/fonts/` with its licence. It is the only thing loaded that is not made by code.
- Players see rarity names (Common, Rare, Epic, Legendary), never "1 in 20" and never the number of a Hoozap. The asset pages show the number in the readout, for feedback.

## Pieces

| Class | For |
|---|---|
| `glass` | a pane; on a button, a button that stands alone |
| `row` | a line in a pane: `<button class="row"><span><b>Name</b><i>small text</i></span></button>`, with a picture in front if it has one |
| `row` with `role="switch"` | a switch; `aria-checked` turns it on, the knob draws itself |
| `row on-to` | a row that leads to another page, with an arrow |
| `letters` | words to choose from that stand alone on the dark, as on the title; a small drop of blood marks the selected one (Korbi, 31 December 2026: a drop, not a claw) |
| `turns`, `turn` | something to turn: a press takes the next of several, dots say how many there are and which is on. With one alone it is no button and has no dots. `turn way` leads to a page |
| `Pools` (engine/drops/drops.ts) | drops at the places of elements, for any page: `fill(element, blood, part)`, `step`, `draw`. The game's are in `play/rings.ts` |
| `vials`, `vial` | drops of blood in a row, each with its name |
| `dex` | a grid of drops with somebody in each: plain, `met` or `unknown` |
| `act` | a large button, several of them in `acts` |
| `tabs` | choices beside each other; `aria-pressed` marks the chosen ones, `aria-current` the page among links. `Look.one(box)` lets the light glide when there is always exactly one |
| `dock`, `name` | the column with name, panel and buttons of a creature |
| `ring`, `bar` | level, stamina, health: a drop of blood, in the game and in the menu. `bar` is for the pages of the assets |
| `kbd`, `gesture` | keys and thumbs |
| `wordmark` | large words of glass that stand alone, such as the name of the game |
| `small` | quiet text |

`Look.glide(box)` gives a box its selection; `Look.page(box)` does it for a whole page of links. Buttons made later take part by themselves. `Look.way(event)` says where a key moves the selection, also out of a field; use it in place of asking for arrow keys. On every asset page Esc presses `a.back`.

## Colours of a creature

`Look.wear(traits)` takes the numbers of `hoozap_traits` and sets the theme: a base from the coat, an accent from the lightning, light text. Lightness is set in OKLCH, so red reads as well as blue. The device keeps the last theme, so the lists have it too. Every species writes its traits in the same order, so all of them get their theme the same way.

## The game's menu

`play/menu.ts`. In the campaign the world stands still while it is open (`cam.still` in `play/host.ts`, and with it the forest's clock). In multiplayer the game goes on and your creature flies by itself. In both the camera goes round to its front. It opens with a press on the drop your creature looks out of, with Esc on a keyboard and with Options on a controller.

- **Your creature looks out of a drop at the top right** while you play, with the drops for level, stamina and health around it (`#open`, `Rings.me`). A press on it opens the menu, so a finger needs no other button. In every drop a creature is seen whole, as large as the round part allows (Korbi, 2 January 2027).
- **Opening it pulls the world into a large drop**, the one of the title (`Drop.step(dt, Menu.isOpen)`, hung by `Menu.front`): your creature is seen in it, live, and the rest is dark with blood in the colour of your creature (`DARK_F` in `engine/drops/look.blood`, drawn by `Rings.draw`). Glass panes on it are dark too, and the selection glows in the colour of the blood (`--blood`).
- **The first screen is the creature** (Korbi, 31 December 2026). The name, with its type after it as a drop in the type's colour that carries the type's sign (classes `storm`, `water`, `fire`, `frost`, `stone` in `site/look.css`) and no word (Korbi, 31 December 2026); then the form, once he has become more than one, rarity and look, each a `turn` that goes on to the next one you have; then the values as drops of blood: level, stamina, rest, health, heal, attack, speed (`Rings.all`), where the number is how much there can be and the blood how much is left, and a press spends a point; then the four attacks, each a `turn` that goes on to the next one that is open and says when more come later ("a click on an attack switches to the next one, if there is another -> we must signal there is another"). At the bottom only Creatures and Settings, and "New version" when there is one. After the name stands the type as a small full drop in its light (`Rings.full`, `Forms.type`; Korbi: "show the type in a drop after the name").
- **Creatures is a grid of creatures in drops** (Korbi, 31 December 2026: "a grid of creatues in drops ... clicking or slashing moves one in a level of depth"), made for hundreds: yours look out of a drop with a little blood in the light of their type, with how many you have; those you have only come across are grey; all others are dark drops with a question mark (`Collection.knows`, `Collection.meet`). A press on one of yours goes one level deeper and makes you one of them: there stand the forms that are open to you and all you have of that species, the rarest first, each in a drop. A press takes a form or a creature; in a fight it shakes and changes nothing, and only your own species opens. The pieces are `drop` and `grid` in `play/menu.ts`. (A slash does not open one yet.)
- **Settings is one way in** (Korbi: "a single button entry point"): it leads to Controls, Profile, Multiplayer (only online), Leave campaign or Leave multiplayer, What beats what and Assets, and has every switch: Sound, Show fps, Touch controls (only where there is a touch screen), Attack cards, Closest player (only online) and Invert up and down. A page added with `under: 'settings'` gets a row there.
- **Profile** (Korbi, 2 January 2027) is a box of its own, `Account` in `play/together.ts`, that opens from the top right of the title and from the settings: the name, the twelve words, Copy, Log in and Log out.
- **Multiplayer on the title** leads to Public, Private and Back. Private opens a box (`Account.room`): Friendly, the link and Play. Whoever opened the link of a private game, or was beaten in one, finds Join first.
- **Leaving** leads back to the title without loading the page again (`Title.quit`). Out of multiplayer it asks once more, because a fight goes on without him.
- The button at the top right closes it, and on a further page leads back.

A script loaded after it adds a page:

    Menu.add({ key: 'together', name: 'Multiplayer', under: 'settings', build(page) { page.append(...) } });

With `says()` a page's row can have other words, and without words there is no row.

Points of a level are spent on the first screen (Korbi, 30 December 2026: a page of its own was hard to find). While there are some, their number stands under the level and each drop that can grow is a button with a plus. Which values there are stands in `VALUES`.

`Menu.redraw()` builds the open page again, `Menu.open('together')` opens it. How to do a move stands in `play/controls.ts`: `{A}` is drawn as a key; `{tap}`, `{hold}`, `{up}`, `{down}`, `{side}` and `{slide}` as gestures, `{north}`, `{east}`, `{south}` and `{west}` as the D-pad. A move without a text for a device is left out there. Combos go into `COMBOS`, in the order of the attacks in the menu. Where a page has nothing further to select, up and down move the page itself.

**The attacks are cards** at the bottom of the game (`play/cards.ts`; Korbi, 2 January 2027): the sign, the name, and a drop with the cost, as full as there is stamina for it. On touch a press attacks and a swipe takes the next attack of that type, and taps and flicks beside the cards do nothing (`controls.taps`). With keys or a controller each card shows what to press, and `1` to `4` or the D-pad take the next one. The switch "Attack cards" in the settings puts them away; then taps and flicks attack. `Cards.cast` is the little animation when an attack is used. A sign is made of the shapes in `play/signs.ts` and stands as `sign` with its attack in the creature's `plug.ts`; without one the card shows the sign of its type.

The drops of blood are `play/rings.ts`, how one fills, sways and drips is `engine/drops/vessel.blood`: `Rings.set('health', { part: .88, of: [176, 200] })`. A drop appears with its first value and is as full as `part`; what is lost runs out below, falls a little way and dissolves. The page only holds its place, its sign and its number, the blood is drawn over the finished picture (`Rings.draw`). `Rings.foe()` gives a small one to put beside somebody else: number and blood are the health that is left. The number inside is what is left, the first of `of`, and for the level it is the level; in the menu it is the most there can be.

`creatures/hoozap/looks.ts` draws the small pictures in a worker, each in the form you would have as that creature, and has the rarity tiles of the creature's own page. The game does not use the tiles any more: there every creature of yours is a drop.

## The touch controls

`play/sticks.ts` shows them, `play/controls.ts` says what they do (Korbi, 2 January 2027). They work like a controller: the left stick steers, the right one turns the camera, A flies or leaps, B dives.

- **Round, never drops.** A and B curve around the top left of the right stick. The sticks rest faintly at the bottom corners and come under the thumb wherever it lands on its half. The bottom centre stays free; on an upright phone they stand above the lowest 100 points.
- **`Controls.taps`** says whether a tap and a flick up attack, beside the sticks and without them.
- Without the switch `Touch controls` nothing is on the screen, and the right thumb does it all: hold, pull down, slide to the side.
- **On a phone the four drops stand in one row** at the top right, 38 points wide, and all of one size.

## A 3D page

`engine/inspect/`. Give it a `panel` and `acts` as `creatures/hoozap/host.ts` does, and `fits`, so that the object stands in the free part of the page. The buttons for angles and parts then wait behind "Tools". Without a panel they are simply at the bottom.

- **`Inspect.moves(list, pick)`** makes the buttons of a page of moves: attacks in the first row, everything else in the second, side by side on a wide screen. It returns a function that marks the one that is shown. Such a page passes `angles: false`, because its moves bring their own view, and has its title from the creature, such as "Slizzle".
- **`one`** is what "Done" does after "Compare": the page shows one again.
- **`aside: true`** on a switch turns the creature to the side, for what cannot be seen from the front.

## The drop on the home screen

- **`Drop` in `play/drop.ts`** hangs into the part of the page that `Title.lay` gives it, takes finger, mouse, key and button, and calls `next()` once it is severed. `Blood` (`Look.blood` in `engine/look.ts`) is the colour, made from the creature's own.
- **The world is drawn once**, into a picture (`Flyer.into`), and the drop shows the square around the creature (`Drop.lens`). So a drop costs one more full-screen shader and no second world.
- **A new family needs a place on the title** if its biome has none yet: `PERCHES` in `play/title.blood`, with something beautiful behind him. Whoever has no wings needs firm ground there.
- **Blood in a shape** (`Drop.film`, `engine/drops/film.blood`) can be any outline given as a field of distances, such as the name. It is a soft skin on a grid that is pushed, parted and swings back; the shader only bends the shape by it.
- **Undisturbed blood must never fall by itself.** After a change to `flow.blood`, let the tests cut it many times.
- What makes it look like blood: a dark, dense rim, light that gathers at the lower right, one short highlight, beads of different sizes. An even bright rim looks like glass.

## The index

Creatures, biomes, the assets of a biome and sounds all look the same (Korbi, 30 December 2026: "One uniform asset UI that is simple to use and understand"). Do not give a new kind of thing a page of another make.

- **One page with tabs:** Creatures, Biomes, Types, Sounds. `/assets/` is the same as its first tab. The tabs are the pages right below `assets` in `site/pages.txt`. A page that is not made from the table, such as Types, writes `<!--tabs-->` where they belong and "Game" as its way back.
- **A tile:** a live picture, a number, a name, a kind. Tiles stand in a grid, three beside each other on a phone, biomes too. Creatures that evolve into each other stand beside each other, with an arrow between them (`--n`).
- **A creature stands in a drop of its own blood** (Korbi, 31 December 2026: the index "becomes a grid of creatures in drops"). It is the game's drop, `vessel` in `engine/drops`, so a change to that drop changes every one. A canvas with `held` beside `live` gets it; `site/live.ts` draws the drop and what it holds into the same canvas, and the painter's `blood(key)` names the blood. The selected drop's rim glows.
- **A biome and what stands in it are drops too**, in the blood of the biome's type: the types have the numbers of their biomes, and `data-type` on the canvas carries it. The colours of the types are `Look.typeBlood(number)` in `engine/look.ts`, for the menu and the pages alike. Biomes are larger drops, three in a row.
- **An entry:** number and kind, name, a large live picture, a sentence or two, then what there is of it, such as versions, evolution, base values and attacks, and at the end "Look closer" with its 3D pages. Only what is built is there.
- The entry of a biome also holds the grid of its assets.
- Back always leads one step up: 3D page, entry, index, game. Where somebody came from that very page, it returns to the same place on it (`Look`). An attack of an evolved form leads to the moves of the first form if it has no page of its own.

**To add something, write one line:**

| New | Where |
|---|---|
| creature or biome | `site/pages.txt`, with `creature` or `biome` in place of the folder, and a line for each of its pages below that address |
| asset of a biome | `ASSETS` in the biome's `gallery.blood` |
| sound | `groups` in `sounds/host.ts` |
| type | `element` in `engine/rules/elements.blood`; it then stands on the page `types/`. A picture of its own inside the ball is one more branch in `site/facts/types.blood` |

`site/list.awk` writes the pages. The evolution page is linked by itself. Values and attacks are not written down: `site/facts/facts.blood` prints them from the numbers the game calculates with, at level 1. A new creature needs one line in it. The assets of a biome are read from its `gallery.blood`.

`site/live.ts` draws every `<canvas class="live" data-show="creature:hoozap">`. The word before the first colon names a painter: `creatures/live.ts` for all creatures (each needs the doors of `creatures/evolutions/form.ts` and its depth in `SOLES`), and one for each biome, named like its folder: `biomes/voltwood/parts/tiles.ts` for `voltwood:fern:4`, an asset and the number of a version. It lets the biome's own `host.ts` draw, one thing at a time and without the sky.

- One graphics context for each painter, which copies every picture into its own canvas: a phone allows a page only a few contexts, and the canvases scroll with the page.
- Tiles use a light form: a creature with a quarter of its triangles, a tree with its first simpler form. The large picture of an entry (`whole`) has all of them.
- Only what is on the screen is drawn. Of the small ones at most six creatures or three assets come in one frame, and take turns. A creature or a biome is only loaded when its first tile comes near the screen, one creature after the other. With reduced motion each is one still picture.
