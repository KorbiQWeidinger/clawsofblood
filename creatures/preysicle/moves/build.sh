#!/bin/sh
# Builds the page of Preysicle's moves into the folder given as the only argument.
set -eu
out=$1
cd "$(dirname "$0")"
mkdir -p "$out" ../../../build
../../../scripts.sh compile
blood build preysicle_moves.root -o ../../../build/preysicle_moves.wasm --emit cdylib --target wasm32-unknown-unknown
(cd .. && blood build preysicle.root -o ../../build/preysicle.wasm --emit cdylib --target wasm32-unknown-unknown)
blood run preysicle_moves.bundle.main -- "$out/index.html"
