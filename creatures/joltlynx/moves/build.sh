#!/bin/sh
# Builds the page of Joltlynx's moves into the folder given as the only argument.
set -eu
out=$1
cd "$(dirname "$0")"
mkdir -p "$out" ../../../build
../../../scripts.sh compile
blood build joltlynx_moves.root -o ../../../build/joltlynx_moves.wasm --emit cdylib --target wasm32-unknown-unknown
(cd .. && blood build joltlynx.root -o ../../build/joltlynx.wasm --emit cdylib --target wasm32-unknown-unknown)
blood run joltlynx_moves.bundle.main -- "$out/index.html"
