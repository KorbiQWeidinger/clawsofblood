#!/bin/sh
# Builds the page of Magmole's moves into the folder given as the only argument.
set -eu
out=$1
cd "$(dirname "$0")"
mkdir -p "$out" ../../../build
../../../scripts.sh compile
blood build magmole_moves.root -o ../../../build/magmole_moves.wasm --emit cdylib --target wasm32-unknown-unknown
(cd .. && blood build magmole.root -o ../../build/magmole.wasm --emit cdylib --target wasm32-unknown-unknown)
cd ..
blood run magmole.bundle.main -- "$out/index.html"
