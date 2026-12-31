# Menus and buttons

One look for the game and every page, chosen by Korbi on 30 December 2026: thin tinted glass over the living world, in the colours of your creature. Modern and see-through, not a fantasy frame.

`site/look.css` draws it, `engine/look.ts` gives it its colours and moves the selection. Every page loads both, before its own scripts: `../../look.css` and `../../look.js`. `build.sh` corrects the depth.

## Rules

- **Never a screenshot** (Korbi, 30 December 2026: "in the pages never use screenshots, always render something real"). What a page shows of a creature, a plant or a place is drawn live by its own code. Where that is not built yet there is only the name. The approved concept picture under "Compare" is the one exception, because it is what the real thing is held against.
- **Minimal** (Korbi, 30 December 2026). A menu holds only what Korbi asked for: no second way to do the same, no explaining sentence, no row that cannot be pressed. Something new needs Korbi's word first.
- **Nothing on the screen explains the controls.** They stand in the menu, only for the device last used.
- **Press everything yourself before showing it**: every button of every page, at its place on the screen, with mouse, touch, keys and controller. Asking the page to click a button proves nothing. Once an invisible box lay over the buttons and only a real press showed it.
- **The world stays visible and sharp.** A pane is a tint of 50 %, the world behind a page of its own gets a veil of 50 %; behind the game's menu are the dark and the drop. **No `backdrop-filter`**: blurring a moving picture costs the phone its frames.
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
| `row on-to` | a row that leads to another page, with an arrow. On the menu's first screen they stand beside each other without one |
| `act` | a large button, several of them in `acts` |
| `tabs` | choices beside each other; `aria-pressed` marks the chosen ones, `aria-current` the page among links. `Look.one(box)` lets the light glide when there is always exactly one |
| `dock`, `name` | the column with name, panel and buttons of a creature |
| `ring`, `bar` | level, stamina, health: a circle in the game, a bar in the menu. Speed and attack have only the bar |
| `kbd`, `gesture` | keys and thumbs |
| `wordmark` | large words of glass that stand alone, such as the name of the game |
| `small` | quiet text |

`Look.glide(box)` gives a box its selection; `Look.page(box)` does it for a whole page of links. Buttons made later take part by themselves. `Look.way(event)` says where a key moves the selection, also out of a field; use it in place of asking for arrow keys. On every asset page Esc presses `a.back`.

## Colours of a creature

`Look.wear(traits)` takes the numbers of `hoozap_traits` and sets the theme: a base from the coat, an accent from the lightning, light text. Lightness is set in OKLCH, so red reads as well as blue. The device keeps the last theme, so the lists have it too. Every species writes its traits in the same order, so all of them get their theme the same way.

## The game's menu

`play/menu.ts`. The game goes on while it is open: your creature flies by itself, the camera goes round to its front, and the world is seen inside of a drop of blood, see below. Only a finger gets a button for it on the screen; with a keyboard it is Esc, with a controller Options. The first screen is the drop, the name and the ways to the pages: Creature, Attacks, Controls, Settings, Play together and Assets. Creature has the species, the forms, what it has left and the looks you have won. On a phone all of it fits without scrolling and leaves room for the drop: a low upright screen has the name at the top left. On a further page the drop hangs in the room that is left, and fades into the dark where there is none. On Attacks one of each type is chosen (`play/attacks.ts`); those of a higher level are there but off, and say which level they need. Every switch is on the page Settings and nowhere else: Sound, Show fps, Closest player (only online) and Invert up and down. The button at the top right closes it, and on a further page leads back. A script loaded after it adds a page, which gets a row:

    Menu.add({ key: 'together', name: 'Play together', build(page) { page.append(...) } });

With `says()` a page's row can have other words, and without words there is no row.

Points of a level are spent on the page Creature. While there are some, their number stands on its button on the first screen, so that they are not overlooked (Korbi, 30 December 2026: a page of its own was hard to find). There it stands beside the level, and each value is a button with a plus. Which values there are stands in `VALUES`.

`Menu.redraw()` builds the open page again, `Menu.open('together')` opens it. How to do a move stands in `play/controls.ts`: `{A}` is drawn as a key; `{tap}`, `{hold}`, `{up}`, `{down}`, `{side}` and `{slide}` as gestures. A move without a text for a device is left out there. Combos go into `COMBOS`, in the order of the page Attacks. Where a page has nothing further to select, up and down move the page itself.

The circles are `play/rings.ts`: `Rings.set('health', { part: .88, of: [176, 200] })`. A circle appears with its first value. `Rings.foe()` gives a small one to put beside somebody else: the number is the level, the ring the health. The number inside is what is left, the first of `of`, and for the level it is the level; the menu shows both numbers of `of`.

`creatures/hoozap/looks.ts` has the rarity tiles and draws the small faces in a worker. In the game the tiles appear once one of your creature's species has been won, and only those of rarities you have. Above the values stand the switch between your species, from the second one on, and the switch between the forms, from the second form on; in a fight both shake and change nothing.

## Drops of blood

Korbi, 31 December 2026: a dark background, and a drop of blood in 3D that shows your creature where it is, "severable with the finger or mouse or a button on the controller", which "should feel like real blood".

- `engine/drops/flow.blood` calculates how blood flows, `look.blood` how it looks, `drops.ts` draws it into any WebGL picture. Nothing in there knows about the menu.
- `play/drop.ts` is the drop of the menu. The game draws its finished picture into a texture (`into` and `over` of `Flyer`), and the drop shows that. The menu opens by going out of the world through the skin of the drop, and closes by falling back in.
- **Severing** brings another creature of yours: first another species by chance, then one of it, always in the highest form it can have. A press on the drop, a swipe through it, pulling until it tears, and with keys and a controller the drop is selected and pressed like a button. In a fight the blood holds and only swings.
- **The colour of the blood** is `Look.blood(traits)`: gold for the white and gold looks, black for the black ones, otherwise that of the lightning or fire.

## A 3D page

`engine/inspect/`. Give it a `panel` and `acts` as `creatures/hoozap/host.ts` does, and `fits`, so that the object stands in the free part of the page. The buttons for angles and parts then wait behind "Tools". Without a panel they are simply at the bottom.

- **`Inspect.moves(list, pick)`** makes the buttons of a page of moves: attacks in the first row, everything else in the second, side by side on a wide screen. It returns a function that marks the one that is shown. Such a page passes `angles: false`, because its moves bring their own view, and has its title from the creature, such as "Slizzle".
- **`one`** is what "Done" does after "Compare": the page shows one again.
- **`aside: true`** on a switch turns the creature to the side, for what cannot be seen from the front.

## The index

Creatures, biomes, the assets of a biome and sounds all look the same (Korbi, 30 December 2026: "One uniform asset UI that is simple to use and understand"). Do not give a new kind of thing a page of another make.

- **One page with tabs:** Creatures, Biomes, Types, Sounds. `/assets/` is the same as its first tab. The tabs are the pages right below `assets` in `site/pages.txt`. A page that is not made from the table, such as Types, writes `<!--tabs-->` where they belong and "Game" as its way back.
- **A tile:** a live picture, a number, a name, a kind. Tiles stand in a grid, three beside each other on a phone. Creatures that evolve into each other share a pane as wide as they are many (`--n`).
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
