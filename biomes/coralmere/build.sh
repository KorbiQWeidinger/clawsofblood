#!/bin/sh
# Builds the endless Coralmere into the folder given as the only argument.
set -eu
out=${1:?usage: build.sh OUTPUT_FOLDER}
cd "$(dirname "$0")"
mkdir -p "$out" build
blood build coralmere.height -o build/coralmere.wasm --emit cdylib --target wasm32-unknown-unknown
../../scripts.sh compile
js=../../build/js
cp build/coralmere.wasm "$js/biomes/coralmere/host.js" "$js/biomes/coralmere/world.js" "$js/engine/fly.js" "$out/"
mark=$(cat "$out/coralmere.wasm" "$out/host.js" "$out/world.js" "$out/fly.js" | cksum | cut -d' ' -f1)
sed -e "s|@@MARK@@|$mark|g" page.html > "$out/index.html"
