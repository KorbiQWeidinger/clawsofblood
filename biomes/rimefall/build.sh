#!/bin/sh
# Builds the endless Rimefall into the folder given as the only argument.
set -eu
out=${1:?usage: build.sh OUTPUT_FOLDER}
cd "$(dirname "$0")"
mkdir -p "$out" build
blood build rimefall.lie -o build/rimefall.wasm --emit cdylib --target wasm32-unknown-unknown
../../scripts.sh compile
js=../../build/js
cp build/rimefall.wasm "$js/biomes/rimefall/host.js" "$js/biomes/rimefall/world.js" "$js/engine/fly.js" "$out/"
mark=$(cat "$out/rimefall.wasm" "$out/host.js" "$out/world.js" "$out/fly.js" | cksum | cut -d' ' -f1)
sed -e "s|@@MARK@@|$mark|g" page.html > "$out/index.html"
