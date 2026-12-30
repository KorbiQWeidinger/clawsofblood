#!/bin/sh
# Builds the page that shows each asset of Voltwood alone, in as many versions as there are numbers, into the folder
# given as the only argument. The module, the shaders and the drawing are the forest's own.
set -eu
out=${1:?usage: build.sh OUTPUT_FOLDER}
cd "$(dirname "$0")"
mkdir -p "$out" ../voltwood/build
(cd ../voltwood && blood build voltwood.root -o build/voltwood.wasm --emit cdylib --target wasm32-unknown-unknown)
../../scripts.sh compile
js=../../build/js/biomes
cp ../voltwood/build/voltwood.wasm "$js/voltwood-forest/host.js" "$js/voltwood-assets/assets.js" "$out/"
mark=$(cat "$out/voltwood.wasm" "$out/host.js" "$out/assets.js" | cksum | cut -d' ' -f1)
sed -e "s|@@MARK@@|$mark|g" page.html > "$out/index.html"
