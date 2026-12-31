# Claws of Blood

A 3D action game in the browser, live at https://clawsofblood.com. Korbi is the architect and makes the game decisions; Claude proposes and builds.

**What is built now: one creature (Hoozap), one biome (Voltwood), some basic moves.** Korbi has since added the menus, the title screen with spawning, landing and running, attacks one by one, flying together online with accounts and kept progress, collecting wild Hoozaps, evolving into Hoovolt and Thunderhoo, and more biomes that are not in the game yet: Coralmere, Cinderscar and Rimefall. **Nothing else until Korbi says so.**
`DESIGN.md` separates that from the ideas for later. An idea written down there is not a task.

## Read before you start

| You are about to | Read |
|---|---|
| build or change a creature, its look or its moves | skill `build-creature`, then `docs/creatures.md` |
| build or change a biome, or anything that grows or stands in it | skill `build-biome`, then `docs/worlds.md` |
| show something to Korbi, or judge how it looks or how fast it is | skill `check-look` |
| build or change a menu, a button or a page around an asset | `docs/menus.md` |
| change how players find, see or count each other, or how progress is kept | `docs/together.md` |
| give something a sound | skill `add-sound` |
| anything else | `docs/working.md`: how we work, and the traps of Blood and the browser |

`README.md` says how to build, how pages get their addresses, and what each folder holds.

## Rules that always hold

- **Small steps.** Build one thing, show it, wait for Korbi's verdict, then go on. The first version was thrown away because it moved too fast.
- **Keep everything minimal. Add nothing Korbi did not ask for:** no extra feature, button, option, switch or text. Have an idea? Suggest it in one sentence and wait. Take out what is no longer needed.
- **Keep the game's screen free.** Nothing on it explains the controls; those are only in the menu, for the device last used. As few keys as possible.
- **Korbi's newest words win** over documents, notes and older picks. When they change a rule, change the document in the same pull request.
- **The game is Blood.** Shapes, rules, movement, physics and sounds are calculated in `.blood`. Shaders are GLSL kept in `.blood` files. TypeScript only draws, reads input and shows buttons.
- **Everything is made by code.** No meshes, textures, images or recordings are loaded. A reference picture is for comparing. Only the font is a file.
- **Pages never show screenshots.** They always draw the real thing live (Korbi, 30 December 2026).
- **Triangles for shapes, particles for sparks, spray, mist and lightning.** The same bird took 39 ms from particles and 10 ms from triangles, and Korbi likes the look better.
- **The same number always gives the same thing**, on every device: worlds, creatures and sounds follow from seeds.
- **Speed is judged on Korbi's iPhone.** A steady 30 fps there is Low Power Mode, not a slow page. Never cut quality without saying so.
- **Try everything by hand before you call it ready.** Open the built page in a real browser and click, touch and press every control you changed, on every screen it appears on, and look at what happens. Passing tests are not enough. How: skill `check-look`.
- **Korbi tests every step on its preview before it goes into the live game.** Don't merge a change to the game before Korbi's OK, even when all checks are green. New creatures are the exception: they go live once other agents have reviewed them. So are improvements to the looks of biomes and their assets (Korbi, 31 December 2026): they go live once they were tried by hand and other agents have looked at them again.
- Before you push: `./check.sh && ./build.sh`. Every pull request gets a preview; give Korbi the link to the page, not to the pull request.
