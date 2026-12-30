# Menus and buttons

One look for the game and every page, chosen by Korbi on 30 December 2026: thin tinted glass over the living world, in the colours of your creature. Modern and see-through, not a fantasy frame.

`site/look.css` draws it, `engine/look.ts` gives it its colours and moves the selection. Every page loads both, before its own scripts: `../../look.css` and `../../look.js`. `build.sh` corrects the depth.

## Rules

- **The world stays visible and sharp.** A pane is a tint of 50 %, the world behind a menu gets a veil of 50 %. **No `backdrop-filter`**: blurring a moving picture costs the phone its frames.
- **One thing glows**: the selection, with a thin edge in the accent colour. It glides from button to button. Pressed is the solid accent. What cannot be done now is dim and shakes.
- **Colours follow the creature.** Never write a colour into a page; use `--ink`, `--soft`, `--accent`, `--deep`. Only stamina (yellow) and health (red) keep theirs.
- **Text stays readable over anything.** `Look.reads(traits)` gives the weakest contrast with pure white behind the glass. It must not fall below 4.3; check it after changing `--veil`, `--pane` or the theme.
- **Touch, mouse, keys and controller do everything**, in both directions of the screen. On a wide screen the panel stands beside the creature, on a tall one below it.
- Font: Geist, in `site/fonts/` with its licence. It and the pictures of the lists in `site/pictures/` are the only things loaded that are not made by code; nothing in the game uses the pictures.
- Players see rarity names (Common, Rare, Epic, Legendary), never "1 in 20" and never the number of a Hoozap. The asset pages show the number in the readout, for feedback.

## Pieces

| Class | For |
|---|---|
| `glass` | a pane; on a button, a button that stands alone |
| `row` | a line in a pane: `<button class="row"><span><b>Name</b><i>small text</i></span></button>`, with a picture in front if it has one |
| `row` with `role="switch"` | a switch; `aria-checked` turns it on, the knob draws itself |
| `act` | a large button, several of them in `acts` |
| `tabs` | choices beside each other; `aria-pressed` marks the chosen ones. `Look.one(box)` lets the light glide when there is always exactly one |
| `dock`, `name` | the column with name, panel and buttons of a creature |
| `ring`, `bar` | level, stamina, health: a circle in the game, a bar in the menu |
| `kbd`, `gesture` | keys and thumbs |
| `wordmark` | large words of glass that stand alone, such as the name of the game |
| `small` | quiet text |

`Look.glide(box)` gives a box its selection; `Look.page(box)` does it for a whole page of links. Buttons made later take part by themselves.

## Colours of a creature

`Look.wear(traits)` takes the numbers of `hoozap_traits` and sets the theme: a base from the coat, an accent from the lightning, light text. Lightness is set in OKLCH, so red reads as well as blue. The device keeps the last theme, so the lists have it too. A second species needs its own way from its dyes to `theme`.

## The game's menu

`play/menu.ts`. A script loaded after it adds a page:

    Menu.add({ key: 'together', name: 'Play together', about: () => '3 online', build(page) { page.append(...) } });

`Menu.redraw()` builds the open page again, `Menu.open('together')` opens it. How to do a move stands in `play/controls.ts`: `{A}` is drawn as a key, `{hold}` as a gesture. Combos go into `COMBOS` there.

The circles are `play/rings.ts`: `Rings.set('health', { part: .88, of: [176, 200] })`. A circle appears with its first value. The number inside is a percentage, for the level it is the level; the menu shows the real numbers.

`creatures/hoozap/looks.ts` has the rarity tiles and draws the small faces in a worker. In the game the tiles appear once a Hoozap has been won.

## A 3D page

`engine/inspect/`. Give it a `panel` and `acts` as `creatures/hoozap/host.ts` does, and `fits`, so that the object stands in the free part of the page. The buttons for angles and parts then wait behind "Tools". Without a panel they are simply at the bottom.

## Lists

`site/pages.txt`, last column: the picture, a file in `site/pictures/` as `.webp` with a transparent ground, cut out of a picture of the page itself. Make a new one when the thing has changed visibly. `later` in place of a folder makes an entry that cannot be opened yet.
