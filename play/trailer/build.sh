#!/bin/sh
# Builds the page of the trailer into the folder given as the only argument. It plays in Voltwood alone, without the other biomes.
set -eu
out=${1:?usage: build.sh OUTPUT_FOLDER}
cd "$(dirname "$0")"
mkdir -p "$out"
packages="hoozap joltlynx"
../../modules.sh play/trailer biomes/voltwood $(printf 'creatures/%s ' $packages) sounds
for name in trailer voltwood $packages; do cp "../../build/$name.wasm" "$out/"; done
js=../../build/js
cp "$js/play/trailer/trailer.js" "$js/biomes/voltwood/host.js" "$js/play/collection.js" "$js/play/forms.js" "$js/play/flock.js" "$js/creatures/hoozap/looks.js" "$out/"
# The list of plugged creatures, with only those who play in it, see play/build.sh.
cat "$js/play/plugs.js" "$js/creatures/hoozap/moves/bolt.js" "$js/play/creatures/hoozap/plug.js" "$js/creatures/joltlynx/moves/jolt.js" "$js/play/creatures/joltlynx/plug.js" > "$out/plugs.js"
mark=$(cat "$out"/*.js "$out"/*.wasm | cksum | cut -d' ' -f1)
sed -e "s|@@MARK@@|$mark|g" page.html > "$out/index.html"
