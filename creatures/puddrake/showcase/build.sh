#!/bin/sh
# A standalone preview. Inline the generated modules so the viewer also runs from file://.
set -eu
out=${1:?usage: build.sh OUTPUT_FOLDER}
cd "$(dirname "$0")"
mkdir -p "$out" ../../../build
../../../scripts.sh compile
(cd .. && blood build puddrake.root -o ../../build/puddrake.wasm --emit cdylib --target wasm32-unknown-unknown)
(cd ../moves && blood build puddrake_moves.root -o ../../../build/puddrake_moves.wasm --emit cdylib --target wasm32-unknown-unknown)
(cd bake && blood run bake.main -- ../../../../build/scale.rgba)
js=../../../build/js
cp page.html "$out/index.html"
cp showcase.css "$js/creatures/evolutions/form.js" "$js/creatures/puddrake/moves/pour.js" "$js/creatures/puddrake/moves/water.js" "$js/creatures/puddrake/showcase/"*.js "$out/"
{
  printf 'const FORMS={puddrake:"'
  base64 < ../../../build/puddrake.wasm | tr -d '\n'
  printf '"}, MOVES_MODULE="'
  base64 < ../../../build/puddrake_moves.wasm | tr -d '\n'
  printf '", SCALE_TILE="'
  base64 < ../../../build/scale.rgba | tr -d '\n'
  printf '";\n'
} > "$out/modules.js"
