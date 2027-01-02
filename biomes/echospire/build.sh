#!/bin/sh
# Builds the endless Echospire into the folder given as the only argument.
set -eu
out=${1:?usage: build.sh OUTPUT_FOLDER}
cd "$(dirname "$0")"
mkdir -p "$out"
../../modules.sh biomes/echospire
js=../../build/js
cp ../../build/echospire.wasm "$js/biomes/echospire/draw.js" "$js/biomes/echospire/world.js" "$js/engine/fly.js" "$out/"
mark=$(cat "$out/echospire.wasm" "$out/draw.js" "$out/world.js" "$out/fly.js" | cksum | cut -d' ' -f1)
sed -e "s|@@MARK@@|$mark|g" page.html > "$out/index.html"
