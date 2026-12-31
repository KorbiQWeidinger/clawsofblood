#!/bin/sh
# Builds the page that shows an asset of Rimefall from all sides, in as many versions as there are numbers, into the folder
# given as the only argument. The live tiles of the index load their scripts from there too.
set -eu
out=${1:?usage: build.sh OUTPUT_FOLDER}
cd "$(dirname "$0")"
mkdir -p "$out" ../build
(cd .. && blood build rimefall.lie -o build/rimefall.wasm --emit cdylib --target wasm32-unknown-unknown)
../../../scripts.sh compile
js=../../../build/js/biomes/rimefall
cp ../build/rimefall.wasm "$js/host.js" "$js/parts/pieces.js" "$js/parts/assets.js" "$js/parts/tiles.js" "$out/"
mark=$(cat "$out/rimefall.wasm" "$out/host.js" "$out/pieces.js" "$out/assets.js" "$out/tiles.js" | cksum | cut -d' ' -f1)
sed -e "s|@@MARK@@|$mark|g" page.html > "$out/index.html"
