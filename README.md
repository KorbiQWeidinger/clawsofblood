# Wildbeat

A 3D action game in the browser, made of particles and written in [Blood](https://github.com/anomalyco/blood).
`DESIGN.md` describes the game it is meant to become.

The game is being rebuilt in small steps. Right now it is an empty page that draws frames and shows its own speed.
The first version, with its world, nine creatures and menus, is on the branch
[`existing-game`](https://github.com/KorbiQWeidinger/wildbeat/tree/existing-game).

Build with Blood 0.0.26:

    ./check.sh
    ./build.sh

`check.sh` checks, lints and tests every package. `build.sh` writes the whole site into `dist/`, which is not committed.
Each page is one self-contained `index.html` in the folder of its address, so `dist/creatures/hoozap/index.html` is `/creatures/hoozap/`. Open `dist/index.html` to run the game.
A folder below `creatures/` or `biomes/` becomes a page by having a `build.sh`, which gets the output folder as its argument and
is run from its own folder. A `package.blood` there is checked and tested as its own package.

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
- `bundle.blood`: folds everything into one page
- `public/`: files copied as they are, such as the icons
- `creatures/hoozap/`: Hoozap, the thunder owl, alone. `shape/` grows its particles, `look/` holds the shaders and `rig/` the joints and
  the camera. Only its right half is grown; the page draws it twice and lets each side differ a little.
- `creatures/hoozap-bold/`: Hoozap from triangles in a comic style: one skin over the whole bird with painted fur on it, in a mirrored rest pose for a rig.
- `creatures/hoozap-triangles/`: an experiment, the same bird built from triangles, on a page that switches between triangles,
  particles and a mix of both and can time them. It loads the particle bird's module as it is and adds its own.
- `engine/inspect/`: the page every creature and biome asset can use to be looked at alone. `inspect.js` says what it needs.
