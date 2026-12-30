# Wildbeat

A 3D action game in the browser, made of particles and written in [Blood](https://github.com/anomalyco/blood).
`DESIGN.md` describes the game it is meant to become.

The game is being rebuilt in small steps. Right now it is an empty page that draws frames and shows its own speed.
The first version, with its world, nine creatures and menus, is on the branch
[`existing-game`](https://github.com/KorbiQWeidinger/wildbeat/tree/existing-game).

Build with Blood 0.0.26 and Node.js, which only runs the TypeScript compiler:

    ./check.sh
    ./build.sh

`check.sh` checks, lints and tests every package and checks the types of the browser side. `build.sh` writes the whole site into `dist/`, which is not committed.
Each page is one self-contained `index.html` in the folder of its address, so `dist/creatures/hoozap/index.html` is `/creatures/hoozap/`. Open `dist/index.html` to run the game.
A folder below `creatures/` or `biomes/`, and `sounds/`, becomes a page by having a `build.sh`, which gets the output folder as its argument and
is run from its own folder. A `package.blood` there is checked and tested as its own package.

## Blood and the browser

The game is Blood. Only what the browser itself has to be told, such as drawing calls, buttons and input, is TypeScript.
There is no framework and no bundler: each `.ts` file becomes one plain script at the same path below `build/js/`, and a page
takes its scripts from there. What a file declares outside of any function is known in every other file.

The types of a module's exports are made from its Blood code on every `./check.sh`. A page loads its module as `HoozapModule`
for the package `hoozap`, so a call that no longer fits the Blood function is an error. `engine/blood.d.ts` holds what all
modules share. `.js` files still work and are compiled along unchecked, but new browser code should be TypeScript.

## Deploys and previews

Every push to `main` is tested, built and put online at https://wildbeat.korbis.dev by `.github/workflows/pages.yml`. When a
test or the build fails, the site stays as it was.

Every open pull request is online at `https://wildbeat.korbis.dev/pr-preview/pr-<number>/` until it is closed. The top of its
description shows the link and whether it is ready. A preview is the pull request merged with `main`, and it is built again
when either changes. Pull requests from forks get no preview, and those with "do not merge" in the title are not
built again when `main` changes.

A preview lives in a folder, not at the root, so pages may only use relative addresses: `favicon.png` or `../../favicon.png`,
never `/favicon.png`.

## Files

- `root.blood`: what the page may ask of the game
- `host/`: the page, the frame loop and the readout, which stays visible while the game is in development
- `scripts.sh`: compiles the TypeScript of all pages into `build/js/`, or checks its types
- `bundle.blood`: folds everything into one page
- `public/`: files copied as they are, such as the icons
- `creatures/hoozap/`: Hoozap, the thunder owl, alone. `shape/` grows its particles, `look/` holds the shaders and `rig/` the joints and
  the camera. Only its right half is grown; the page draws it twice and lets each side differ a little.
- `creatures/hoozap-bold/`: Hoozap from triangles in a comic style: one skin over the whole bird with painted fur on it, in a mirrored rest pose for a rig.
- `creatures/hoozap-triangles/`: an experiment, the same bird built from triangles, on a page that switches between triangles,
  particles and a mix of both and can time them. It loads the particle bird's module as it is and adds its own.
- `creatures/hoozap-bold/rig/rig.blood`: the joints of the bird built from triangles, as the graphics card moves them.
- `creatures/hoozap-flight/`: Hoozap flying, at `/creatures/hoozap-flight/`. `flight.blood` holds the rules of flying and knows nothing of the
  world, so any land can use it: it is told how the air moves, how high the ground is and what lies ahead. `pose.blood` turns the flight into joints,
  `camera.blood` follows him, `world.blood` is a simple land to try it over. `window.flight` in `host.ts` flies by fixed controls for pictures.
- `engine/inspect/`: the page every creature and biome asset can use to be looked at alone. `inspect.ts` says what it needs.
- `sounds/sound.ts`: how every page plays sounds. It becomes `/sounds/sound.js`, holds the one list of what is heard when, and its top says how
  to use it. A page needs a full `./build.sh` to have it next to it; without it the page has to stay silent, not break.
- `sounds/`: the page to try sounds on, at `/sounds/`, and the code that makes them. `kit.blood` is the workshop (noise, filters,
  a voice made of harmonics, the hall), `lightning.blood`, `music.blood` and `hoot.blood` hold three sounds each,
  `charge.blood` the one of Hoozap charging up, `water.blood` the waterfall, `leaves.blood` the wind in the leaves. `root.blood` is the
  door: one call calculates a sound for a given strength, distance and seed, so the game can ask for each strike as it happens.
  `LEVELS` there makes the options equally loud. Measured over any 0.4 s at the page's first settings, a strike peaks near -11 LUFS
  and a hoot near -16; music averages about -19. Measure again after changing how something sounds.
