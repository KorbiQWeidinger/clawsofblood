#!/bin/sh
# Builds the endless Voltwood made of triangles into the folder given as the only argument. Its module is Voltwood's own.
set -eu
out=${1:?usage: build.sh OUTPUT_FOLDER}
cd "$(dirname "$0")"
mkdir -p "$out" ../voltwood/build
(cd ../voltwood && blood build voltwood.root -o build/voltwood.wasm --emit cdylib --target wasm32-unknown-unknown)
../../scripts.sh compile
js=../../build/js
cp ../voltwood/build/voltwood.wasm "$js/biomes/voltwood-forest/host.js" "$js/engine/fly.js" "$out/"
mark=$(cat "$out/voltwood.wasm" "$out/host.js" "$out/fly.js" | cksum | cut -d' ' -f1)
sed -e "s|@@MARK@@|$mark|g" -e 's|Voltwood · Wildbeat|Voltwood forest from triangles · Wildbeat|' -e 's|voltwood.js|host.js|' -e 's|<script src="fly.js|<script src="../../sounds/sound.js"></script>\n-e 's|voltwood.js|host.js|'|' ../voltwood/host/page.html > "$out/index.html"
