#!/bin/sh
# Builds the page of Coralray's moves into the folder given as the only argument.
set -eu
out=$1
cd "$(dirname "$0")"
mkdir -p "$out" ../../../build
../../../scripts.sh compile
blood build coralray_moves.root -o ../../../build/coralray_moves.wasm --emit cdylib --target wasm32-unknown-unknown
(cd .. && blood build coralray.root -o ../../build/coralray.wasm --emit cdylib --target wasm32-unknown-unknown)
cd ../../evolutions && blood run evolutions.bundle.main -- moves "$out/index.html" Coralray coralray puddrake/moves/pour puddrake/moves/water coralray/moves/surf coralray/moves/moves
