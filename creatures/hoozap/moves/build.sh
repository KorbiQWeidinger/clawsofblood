#!/bin/sh
# Builds the page of Hoozap's moves into the folder given as the only argument. It is his own page with one more module.
set -eu
out=$1
cd "$(dirname "$0")"
mkdir -p "$out" ../../../build
../../../scripts.sh compile
blood build hoozap_moves.root -o ../../../build/hoozap_moves.wasm --emit cdylib --target wasm32-unknown-unknown
cd ..
blood build hoozap.root -o ../../build/hoozap.wasm --emit cdylib --target wasm32-unknown-unknown
blood run hoozap.bundle.main -- ../../build/hoozap.wasm "$out/index.html" ../../build/hoozap_moves.wasm
