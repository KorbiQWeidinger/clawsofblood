#!/bin/sh
# Builds the page of the ram's moves into the folder given as first argument. With a
# second one the page has been built already, for another form's address.
set -eu
out=$1
cd "$(dirname "$0")"
mkdir -p "$out" ../../../build
if [ $# = 1 ]; then
  ../../../scripts.sh compile
  blood build pebbleat_moves.root -o ../../../build/pebbleat_moves.wasm --emit cdylib --target wasm32-unknown-unknown
  (cd .. && blood build pebbleat.root -o ../../build/pebbleat.wasm --emit cdylib --target wasm32-unknown-unknown)
fi
cd ../../evolutions && blood run evolutions.bundle.main -- moves "$out/index.html" "Stone ram" pebbleat pebbleat/moves/moves
