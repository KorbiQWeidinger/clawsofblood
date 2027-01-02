#!/bin/sh
# Builds the page of the trailer into the folder given as the only argument. It plays in the one world, like the game.
set -eu
out=${1:?usage: build.sh OUTPUT_FOLDER}
cd "$(dirname "$0")"
mkdir -p "$out"
# Who plays in it, by the folder in play/creatures, and the modules in creatures/ that draw them.
plugs="hoozap puddrake slizzle joltlynx flurrup pebbleat scorpyst"
biomes=$(sed -n 's/^pub const ALL: .* = \[\(.*\)\].*/\1/p' ../../biomes/border/border.blood | tr -d , | tr A-Z a-z)
../../modules.sh build/world/play/trailer $(printf 'build/world/biomes/%s ' border $biomes) $(printf 'creatures/%s ' $plugs) sounds
cp ../../build/world/trailer.wasm ../../sounds/spitblood/voice.wasm "$out/"
cat ../../sounds/spitblood/LICENSE ../../sounds/spitblood/NOTICE.md > "$out/voice-license.txt"
for name in border $biomes; do cp "../../build/world/$name.wasm" "$out/"; done
for name in $plugs; do cp "../../build/$name.wasm" "$out/"; done
js=../../build/js
cp "$js/play/trailer/trailer.js" "$js/biomes/lands.js" "$js/play/collection.js" "$js/play/forms.js" "$js/play/flock.js" "$js/play/letters.js" "$js/creatures/hoozap/looks.js" "$out/"
guests=
for name in $biomes; do
  if [ -f "$js/biomes/$name/host.js" ]; then cp "$js/biomes/$name/host.js" "$out/$name.js"; else cp "$js/biomes/$name/draw.js" "$out/$name.js"; fi
  [ "$name" = voltwood ] || guests="$guests<script src=\"$name.js?@@MARK@@\"></script>"
done
# The list of plugged creatures with those who play in it, and the scripts their plug.ts names, each once, see play/build.sh.
cp "$js/play/plugs.js" "$out/plugs.js"
bundled=
for name in $plugs; do
  for used in $(sed -n 's|^/// <reference path="\(.*\)\.ts" />.*|\1|p' "../creatures/$name/plug.ts"); do
    script=$(cd "$js/play/creatures/$name" && realpath "$used.js")
    case " $bundled " in *" $script "*) ;; *) bundled="$bundled $script"; cat "$script" >> "$out/plugs.js" ;; esac
  done
  cat "$js/play/creatures/$name/plug.js" >> "$out/plugs.js"
done
mark=$(cat "$out"/*.js "$out"/*.wasm | cksum | cut -d' ' -f1)
sed -e "s|@@GUESTS@@|$guests|" -e "s|@@MARK@@|$mark|g" page.html > "$out/index.html"
