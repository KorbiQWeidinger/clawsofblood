# How we work

What building the first creature and the first biome taught us. `docs/creatures.md` and `docs/worlds.md` say how each is made.

## With Korbi

- **One step, one look.** After each step Korbi gets a link that opens on the phone, two or three pictures, and one line on what to judge. The next step starts from the verdict.
- **Order of work, set by Korbi:** the creature and the biome each look right standing still; then the rig and the moves; then both together; then physics and fighting; evolutions last.
- **A step goes live once it was tried by hand, another agent has reviewed it and the checks are green** (Korbi, 31 December 2026). Korbi tests in the live game or on the preview. Merging puts it live. Changes to documents alone need no review.
- **Try it by hand first.** Menu buttons that could not be clicked once reached Korbi, although every test had passed. The skill `check-look` says how to try a page.
- **Judge it yourself first.** Compare close-ups with the target picture before showing anything (skill `check-look`). Korbi looks where things meet: neck, eye, wing joint, roots, shores, cliff edges, branch forks.
- **Minimal.** Build what was asked and nothing beside it. A menu once came with an "invert up and down" switch, a "start over" button and the name of the game, and Korbi had asked for none of them. Before showing something, go through every button, option and line of text on it: who asked for this? If nobody did, take it out and suggest it in words.
- **Offer choices where taste decides.** A few for a menu or a look. Korbi picks before it is built in. Sounds are the exception: Claude makes and picks them. Say what you chose yourself, so that it can be overruled.
- **Name single things.** Every random version has a number, so feedback can be "fern 4821" or "Hoozap 24".
- **Say what got worse.** Fewer triangles, a lower resolution, something left out on phones: say it with the result.
- **Try big changes small.** Triangles were first tried on one bird and one small island, next to the old version, before anything was rebuilt.

## Looks

- **Simple and bold beats realistic.** The realistic Hoozap with 1.7 million particles looked worse than large clean shapes with painted light. Detail has to serve the outline.
- **Outline first, then large shapes, then surface.** If the bare silhouette is wrong, no feather or leaf saves it.
- **One continuous surface.** Things that belong together melt into each other. Parts stuck together show at every joint.
- **Subtle variation.** Two sides of a creature, or two of a kind, differ by a hair. More was "too much variance".
- **Everything has a reason to be where it is.** Most of the ground stays calm; crowding made the forest worse.
- **Nothing changes its shape when you come closer.** Simpler versions for the distance keep the outline.

## Seeds

- A feature takes its number from a hash of the seed and **its own name**, never from a running sequence. A feature added later then leaves all others as they were.
- Never rename a feature or reuse a name: everything grown before would change. Pin a few with a test.
- Hash with whole numbers. Fractions can round differently on another device.
- In a world, hash the place on the grid together with a number for the purpose.

## Speed

- The goal is 60 fps on Korbi's iPhone with the creature in the biome.
- Two things decided the speed of the forest there: **triangles** and **draw calls**. Below about 410,000 triangles it held 55 to 60 fps, above about 430,000 it fell to around 30, whatever the resolution. Those numbers are from one round on one phone, so measure again.
- A Mac, a processor-only browser in the cloud and an emulated phone say nothing about the phone's speed. They only count triangles and draw calls, which is still worth doing before each push.
- Read the readout for `fps`, triangles, draw calls and resolution. If the resolution dropped, the speed was bought with it.
- Give way in this order: things nobody can see, simpler forms further away, fewer draw calls, then resolution. The outline and the creature's face never.
- In the game the readout is a switch in the menu, off by default. The asset pages show it, because they are for judging.

## Blood

- Version 0.0.26, fixed in every `package.blood`. Packages can use each other only as members of `workspace.blood`; it names the version, and its members must not. Its own guide is `share/skill/SKILL.md` in the installed toolchain, and `blood guide` lists more. Read it before writing Blood; the language is young and changes.
- `cd` into the package, then `blood test --release` while working. `blood check` and `blood lint` once at the end. `./check.sh quick` does all three for what your changes since `origin/main` can affect, `./check.sh` for everything.
- To see a change in the browser, `./build.sh play` builds only the game, see `README.md`. Nothing is compiled again that did not change.
- Only one `blood` at a time works in a workspace, others wait for it. Packages outside of it run side by side, and so do members with `--slot NAME`, which gives each a store of its own. `modules.sh` does that.
- On Korbi's Mac only one heavy command runs at a time, because Korbi works on it: start checks, builds and browser runs there as `~/Projects/claws-of-blood-tests/turn ./check.sh`. It waits for its turn and uses at most 6 cores (Korbi, 2 January 2027).
- Each package has at least one test. Exports start with the package's name: `voltwood_land`.
- A file is one subject, starts with `///` saying what it is, and stays readable: another session continues it without you.
- Places in the world are `f64`. Turn them into `f32` only after taking the camera's or the tile's place away.
- State that lives on between calls stays behind a handle of `std.hot`. A handle is a `u64`, which is a `bigint` in TypeScript.
- Keep rules apart from drawing. A rule that knows nothing of the page can be tested.

## Units

Metres, seconds and radians. `y` is up. At yaw 0 one looks along -z, a positive yaw turns right, a positive pitch looks up. A creature's mesh has units of its own; its moves say how many metres one is, 0.30 for Hoozap, whose wings then span about two metres.

## Blood and the page

- **Read the module's memory only after the call.** A call can make the memory grow, and an array made before is then empty.
- A buffer that may be too small gets its size reported and returns 0. The page must check that.
- Heavy calculating runs in workers, so the picture never stops for it.
- Vertices are packed. Say in one place what each bit means, and test the ranges: the shader trusts them blindly.
- Constants that exist in Blood and in GLSL carry the word "Mirrored in" and the other file's name.
- New browser code is TypeScript. No framework, no bundler, no imports. A file's top-level names are known to the other files.
- Pages use relative addresses only, because a preview lives in a folder.
- A page without sound, without a controller or with reduced motion still works.
- Every page that draws can be held: with `#hold` in the address it draws only when told, for pictures and tests.

## Controls

- Touch, controller, keyboard and mouse all do everything. Korbi uses a Mac: no function keys.
- **The game's screen stays as free as possible, and nothing on it but the cards of the attacks explains the controls** (see `docs/menus.md`). No other hint and no "press A". On a touch screen there are two sticks and the round buttons A and B (Korbi, 2 January 2027), fainter until a thumb holds them; `Touch controls` in the settings takes them away, and the thumbs then work without anything on the screen.
- Controls are looked up in the menu. It shows those of the device last used, and changes when another one is used.
- **As few keys as possible, and the common ones.** Before a new move gets a key of its own, look for one it can share. Attacks are short combinations of two buttons, like Q, QQ, QQE and E in Korbi's example. The exact keys are in `play/controls.ts`.
- All menus and buttons share one look, chosen by Korbi: `docs/menus.md`.

## Git

- A branch and a pull request per step. The preview link is at the top of its description.
- `main` is protected: changes only through a pull request, merged as **squash**, once the job `check` has passed. No force push, no deletion. Renaming that job would block every merge until the ruleset is changed too.
- A squash gives the whole pull request one new commit on `main`. A branch that contained the merged one doesn't know that commit, so merge `main` into it next and expect conflicts where both changed the same lines. Never go on working on a merged branch; start it again from `main`.
- Never merge a pull request titled "do not merge", nor the branches of the first version (`existing-game`, `claude/particle-monster-game`, `claude/creature-*`, `claude/multiplayer`). Copy what you need out of them.
- One person changes one file at a time: before you restructure what another thread works on, ask it.
