#!/bin/sh
# Builds Voltwood into the folder given as the only argument: the endless forest, and a page for each thing in it.
set -eu
out=${1:?usage: build.sh OUTPUT_FOLDER}
cd "$(dirname "$0")"
engine=../../engine
js=../../build/js
mkdir -p build "$out"
../../scripts.sh compile
blood build voltwood.root -o build/voltwood.wasm --emit cdylib --target wasm32-unknown-unknown
cp build/voltwood.wasm "$js/biomes/voltwood/host/voltwood.js" "$js/engine/fly.js" inspiration.png "$out/"
cp "$js/engine/inspect/inspect.js" "$out/inspect.js"
# Browsers keep files for a while; an address that changes with the contents never mixes an old script with a new module.
mark=$(cat "$out/voltwood.wasm" "$out/voltwood.js" "$out/fly.js" "$out/inspect.js" | cksum | cut -d' ' -f1)
sed -e "s|@@MARK@@|$mark|g" host/page.html > "$out/index.html"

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
