#!/bin/sh
# Builds the page of Scorpyst's moves into the folder given as the only argument.
set -eu
out=$1
cd "$(dirname "$0")"
mkdir -p "$out" ../../../build
../../../scripts.sh compile
blood build scorpyst_moves.root -o ../../../build/scorpyst_moves.wasm --emit cdylib --target wasm32-unknown-unknown
(cd .. && blood build scorpyst.root -o ../../build/scorpyst.wasm --emit cdylib --target wasm32-unknown-unknown)
cd ../../evolutions && blood run evolutions.bundle.main -- moves "$out/index.html" Scorpyst scorpyst scorpyst/moves/moves
