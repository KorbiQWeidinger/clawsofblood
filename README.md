# Wildbeat

A 3D action game in the browser, made of particles and written in [Blood](https://github.com/anomalyco/blood).
`DESIGN.md` describes the game it is meant to become.

The game is being rebuilt in small steps. Right now it is an empty page that draws frames and shows its own speed.
The first version, with its world, nine creatures and menus, is on the branch
[`existing-game`](https://github.com/KorbiQWeidinger/wildbeat/tree/existing-game).

Open `docs/index.html` to run it. It is one self-contained file, and GitHub Pages serves it at https://wildbeat.korbis.dev.

Build with Blood 0.0.26:

    blood check && blood lint && blood test --release
    ./build.sh

- `root.blood`: what the page may ask of the game
- `host/`: the page, the frame loop and the readout, which stays visible while the game is in development
- `bundle.blood`: folds everything into `docs/index.html`
