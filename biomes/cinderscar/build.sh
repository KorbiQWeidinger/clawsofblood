#!/bin/sh
# Builds the endless Cinderscar into the folder given as the only argument.
set -eu
out=${1:?usage: build.sh OUTPUT_FOLDER}
cd "$(dirname "$0")"
mkdir -p "$out" build
blood build cinderscar.root -o build/cinderscar.wasm --emit cdylib --target wasm32-unknown-unknown
../../scripts.sh compile
js=../../build/js
cp build/cinderscar.wasm "$js/biomes/cinderscar/draw.js" "$js/biomes/cinderscar/world.js" "$js/engine/fly.js" "$out/"
mark=$(cat "$out/cinderscar.wasm" "$out/draw.js" "$out/world.js" "$out/fly.js" | cksum | cut -d' ' -f1)
sed -e "s|@@MARK@@|$mark|g" page.html > "$out/index.html"
