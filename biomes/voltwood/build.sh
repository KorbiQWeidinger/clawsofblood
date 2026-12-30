#!/bin/sh
# Builds Voltwood into the folder given as the only argument: the endless forest, and a page for each thing in it.
set -eu
out=${1:?usage: build.sh OUTPUT_FOLDER}
cd "$(dirname "$0")"
engine=../../engine
mkdir -p build "$out"
blood build voltwood.root -o build/voltwood.wasm --emit cdylib --target wasm32-unknown-unknown
cp build/voltwood.wasm host/voltwood.js "$engine/fly.js" inspiration.png "$out/"
cp "$engine/inspect/inspect.js" "$out/inspect.js"
cp host/page.html "$out/index.html"

# The shared inspection page, loading the forest's own scripts instead of holding them.
asset() { # folder, title
  mkdir -p "$out/$1"
  sed -e "/@@STYLE@@/{r $engine/inspect/inspect.css" -e 'd}' \
    -e "s|^const WASM=.*|const SHOW=\"$1\", BASE=\"../\";|" -e '/@@INSPECT@@/d' \
    -e 's|^@@HOST@@$|</script><script src="../inspect.js"></script><script src="../fly.js"></script><script src="../voltwood.js">|' \
    -e "s|@@TITLE@@|$2|g" -e 's|"../../favicon.png"|"../../../favicon.png"|' "$engine/inspect/page.html" > "$out/$1/index.html"
}
asset tree "Great tree"
asset parasol-tree "Parasol tree"
asset nest-tree "Nest tree"
asset standing-stone "Standing stone"
asset fern "Fern"
asset mushroom "Mushrooms"
asset boulder "Boulder"
asset lightning "Lightning"
