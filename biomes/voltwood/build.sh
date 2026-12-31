#!/bin/sh
# Builds the endless Voltwood into the folder given as the only argument.
set -eu
out=${1:?usage: build.sh OUTPUT_FOLDER}
cd "$(dirname "$0")"
mkdir -p "$out" build
blood build voltwood.props -o build/voltwood.wasm --emit cdylib --target wasm32-unknown-unknown
../../scripts.sh compile
js=../../build/js
cp build/voltwood.wasm "$js/biomes/voltwood/host.js" "$js/engine/fly.js" "$out/"
mark=$(cat "$out/voltwood.wasm" "$out/host.js" "$out/fly.js" | cksum | cut -d' ' -f1)
sed -e "s|@@MARK@@|$mark|g" page.html > "$out/index.html"
