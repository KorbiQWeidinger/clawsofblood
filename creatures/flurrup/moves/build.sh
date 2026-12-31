#!/bin/sh
# Builds the page of the ice wolf's moves into the folder given as the only argument. All three forms use the same page.
set -eu
out=$1
cd "$(dirname "$0")"
mkdir -p "$out" ../../../build
../../../scripts.sh compile
blood build flurrup_moves.root -o ../../../build/flurrup_moves.wasm --emit cdylib --target wasm32-unknown-unknown
(cd .. && blood build flurrup.root -o ../../build/flurrup.wasm --emit cdylib --target wasm32-unknown-unknown)
cd ../../evolutions && blood run evolutions.bundle.main -- moves "$out/index.html" "Ice wolf" flurrup flurrup/moves/freeze flurrup/moves/frost flurrup/moves/moves
