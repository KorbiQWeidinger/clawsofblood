#!/bin/sh
# Builds the game page into the folder given as the first argument. With a second argument only the page itself is written;
# it loads everything else from there, so that two addresses share one game: build.sh OUTPUT_FOLDER [WAY_TO_THE_OTHER_PAGE]
set -eu
out=${1:?usage: build.sh OUTPUT_FOLDER [BASE]}
base=${2:-./}
cd "$(dirname "$0")"
build=$(cd .. && pwd)/build/play
mkdir -p "$out" "$build"
module() { (cd "$1" && blood build "$2.root" -o "$build/$2.wasm" --emit cdylib --target wasm32-unknown-unknown); }
module . play
module ../biomes/voltwood voltwood
module ../creatures/hoozap hoozap
../scripts.sh compile
js=../build/js
cp "$js/play/controls.js" "$js/play/collection.js" "$js/play/rings.js" "$js/play/menu.js" "$js/play/birth.js" "$js/play/title.js" "$js/creatures/hoozap/looks.js" "$js/creatures/hoozap/moves/bolt.js" "$build/"
cp "$js/play/host.js" "$build/play.js"
cp "$js/biomes/voltwood/host.js" "$build/forest.js"
files="play.wasm voltwood.wasm hoozap.wasm bolt.js controls.js looks.js collection.js rings.js menu.js birth.js title.js play.js forest.js"
mark=$(cd "$build" && cat $files | cksum | cut -d' ' -f1)
if [ "$base" = ./ ]; then (cd "$build" && cp $files "$out/"); fi
sed -e "s|@@MARK@@|$mark|g" -e "s|@@BASE@@|$base|g" page.html > "$out/index.html"
