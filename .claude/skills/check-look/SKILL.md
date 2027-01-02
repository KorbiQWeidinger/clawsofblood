---
name: check-look
description: Try Claws of Blood pages by hand in a real browser, take pictures and fly-through films of them, compare them with the target picture, count triangles and draw calls, and show a result to Korbi. Use before showing any change, before calling anything ready, and whenever speed is discussed.
---

# Check how it looks and how fast it is

The scripts here open the built site without a graphics card. Colours and shapes are right, speed is not. Only `try.js` uses the one of a Mac, see "Try it by hand".

## Pictures

Build first (`./build.sh`; for one page `cd` to its folder and run `./build.sh` with an output folder). Then, from the repository:

    node .claude/skills/check-look/pictures.js ADDRESS FOLDER NAME=EXPRESSION...

`ADDRESS` is the page's address below `dist/`, `FOLDER` lies outside the repository, and each expression gives one picture. Take many in one call; opening the page is the slow part.

A creature or anything on the inspection page, `shot(view, width, height)`:

    'front=shot({yaw:0},900,600)' 'back=shot({yaw:Math.PI},900,600)' 'face=shot({far:4,focus:[0,1.1,0]},900,600)'

One moment of a move, at `assets/creatures/hoozap/moves`, by the name of the move and the seconds into it:

    'dive=shot({...(await window.Moves).at("dive",1.8),yaw:.7},900,600)'

The game, `await flight.picture(width, height, { yaw, up, far })` at the address `''`, with `yaw` from behind him:

    'turn=(flight.fly(2,{turn:.4,flap:1}), await flight.picture(960,540,{yaw:2.4,up:.2,far:9}))'

A place in the forest (`assets/biomes/voltwood/3d`; in Coralmere the same with `coralmere`, and what counts is in `coralmere.drawn`):

    'pool=(Object.assign(voltwood.cam,{x:199,y:4,z:47,yaw:1.5}), voltwood.instant=true, await voltwood.settle(960,540), voltwood.shot(960,540))'

Then open the pictures and look at them. `TOUCH=1` opens the page as a phone does, with the simpler forms used there.

## Try it by hand

Do this for everything that can be used, before you say it is ready. Pictures and tests don't show a button that something invisible covers.

1. Open the built page **without** `#hold`, as a player would, with Playwright. Once with mouse and keyboard, once as a phone (`devices['iPhone 15 Pro landscape']`, and upright).
2. List every control that changed and every screen it appears on, submenus too. Go to each the way a player does, from the start of the page.
3. Use each with real input: `locator.click()`, `locator.tap()`, `page.keyboard.press()`. These fail when something covers the control. **Never `element.click()` inside the page and never `force: true`**: both also "work" on a button nobody can reach.
4. After each one, check that what it promises happened, and take a picture and look at it. Then go back, and close and open the menu again: the second time often breaks.
5. For touch, also press near the edges of the control, and drag and scroll where the page allows it. For a controller, give the page a stand-in for `navigator.getGamepads` and walk through every item.
6. Watch the page's errors while you do it.

7. Look at the game's screen while playing: no text about controls on it. Then open the controls in the menu after using each device, and check that it shows that device.
8. For every button, option and text you see: did Korbi ask for it? If not, take it out and suggest it in your reply instead.

Say in your reply what you tried and what you could not, such as a real phone or a real controller.

### The same by script, on a Mac

`try.js` does most of steps 1 to 6 for the game on the Mac's own graphics card, with real keys, clicks and touches. Build first, with `./build.sh`, or `./build.sh play` after a change to the game alone. Then:

    NODE_PATH=/some/folder/node_modules node .claude/skills/check-look/try.js FOLDER puddrake
    NODE_PATH=/some/folder/node_modules node .claude/skills/check-look/try.js FOLDER

- **While working, run only what you changed:** a family (`hoozap`, `puddrake`, `slizzle`, `joltlynx`), or `menu` or `phone`. The whole set runs once, before a merge, and takes a good two minutes; a family takes up to 40 seconds. `--list` names the cases.
- It needs Chrome and Playwright, which is not part of the repository: `NODE_PATH` or `PLAYWRIGHT` says where it is. `FOLDER` lies outside the repository and gets the pictures. Look at them: a script does not see what is ugly.
- Each case is a line with its seconds, its fps, and `ok` or what went wrong. `TOO SLOW TO JUDGE` says nothing about the game: run that case again when the Mac has less to do.
- Two pages run side by side and take just under 3 GB. `--side=1` is gentler, `--side=3` takes 4 GB. Run one heavy thing at a time.
- `DIST=/other/dist` tries another build, `--at=ADDRESS` a page that is served elsewhere, such as a preview.
- How far up the dashes carry stands in `DASHES` in `cases.js`. A change to them changes the numbers there. The cases ending in `-limit` try that nobody who cannot fly gets higher than the rules allow.
- A new creature gets its name in `FAMILIES` and its forms in `FORM` and `SMALL`. Add no case for a colour or a single form, and try what is the same for all with one creature only.
- It does not try playing together, a controller, sound, the evolution, or a real phone. The fps are those of this Mac.

## Film of a biome

    node .claude/skills/check-look/film.js ADDRESS FOLDER 0,1,2 2

It flies at places 0, 1 and 2 for two seconds each, which takes about a minute, and prints the most triangles seen. A place can also be `x/z/yaw`. Run more places in further calls. Look at `sheet.jpg`, then at the single pictures of anything odd. Before you call something a fault, make sure it is not the pilot flying too close.

## Compare with the target

1. Put your picture and the inspiration picture side by side at the same crop and size.
2. Outline first, as if both were black shapes. Then large shapes, colours, then details.
3. Go through the close-ups. Creature: eye, neck, wing or limb joint, thigh, feet, back. Biome: roots, shore, cliff edge, branch fork, the horizon.
4. Write down the three largest differences and fix those. Repeat until what is left is a matter of taste.
5. For a change that should change nothing, compare the files: software rendering gives the same bytes for the same picture. The endless forest is the exception; it varies a little between runs.

## Speed

- Compare triangles and draw calls at the same places before and after. That is the most this machine can say.
- `window.measure(view, w, h)` on a creature's page and `#costs` on the forest's page time the device that opens them.
- Only Korbi's iPhone decides. Ask for a screenshot of the readout at one or two named places. In the game it has to be turned on in the menu first. It needs normal power mode: a steady 30 fps means Low Power Mode.
- Report the resolution with the fps.

## Show it to Korbi

- The link to the page in the preview, opening on the thing itself (`?hoozap=24`, `?fern=4821`).
- At most three pictures, or a film when it moves. At double pixel density: ask for twice the size.
- One line on what changed, one on what to judge, and what got worse if anything did.
