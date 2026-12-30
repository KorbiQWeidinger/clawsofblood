#!/bin/sh
# Builds the first Voltwood, made of particles, into the folder given as the only argument: the forest, and a page for each
# thing in it. Its module is still the one of the biome.
set -eu
out=${1:?usage: build.sh OUTPUT_FOLDER}
cd "$(dirname "$0")"
engine=../../engine
js=../../build/js
biome=../../biomes/voltwood
mkdir -p "$biome/build" "$out"
../../scripts.sh compile
(cd "$biome" && blood build voltwood.root -o build/voltwood.wasm --emit cdylib --target wasm32-unknown-unknown)
cp "$biome/build/voltwood.wasm" "$js/earlier/voltwood-particles/voltwood.js" "$js/engine/fly.js" "$biome/inspiration.png" "$out/"
cp "$js/engine/inspect/inspect.js" "$out/inspect.js"
# Browsers keep files for a while; an address that changes with the contents never mixes an old script with a new module.
mark=$(cat "$out/voltwood.wasm" "$out/voltwood.js" "$out/fly.js" "$out/inspect.js" | cksum | cut -d' ' -f1)
sed -e "s|@@MARK@@|$mark|g" -e 's|"host.js|"voltwood.js|' -e '/sound.js/d' "$biome/page.html" > "$out/index.html"

# The shared inspection page, loading the forest's own scripts instead of holding them.
asset() { # folder, title
  mkdir -p "$out/$1"
  sed -e "/@@STYLE@@/{r $engine/inspect/inspect.css" -e 'd}' \
    -e "s|^const WASM=.*|const SHOW=\"$1\", BASE=\"../\", MARK=\"$mark\";|" -e '/@@INSPECT@@/d' \
    -e 's|^@@HOST@@$|</script><script src="../inspect.js?@@MARK@@"></script><script src="../fly.js?@@MARK@@"></script><script src="../voltwood.js?@@MARK@@">|' \
    -e "s|@@MARK@@|$mark|g" -e "s|@@TITLE@@|$2|g" -e 's|"../../favicon.png"|"../../../favicon.png"|' "$engine/inspect/page.html" > "$out/$1/index.html"
}
asset tree "Great tree"
asset parasol-tree "Parasol tree"
asset nest-tree "Nest tree"
asset standing-stone "Standing stone"
asset fern "Fern"
asset mushroom "Mushrooms"
asset boulder "Boulder"
asset lightning "Lightning"
