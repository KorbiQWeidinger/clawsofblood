#!/bin/sh
# Builds the comparison page into the folder given as the only argument. It holds both birds, so it builds both modules.
set -eu
out=$1
cd "$(dirname "$0")"
mkdir -p "$out" ../../build
../../scripts.sh compile
blood build facets.root -o ../../build/facets.wasm --emit cdylib --target wasm32-unknown-unknown
(cd ../hoozap-particles && blood build particles.root -o ../../build/particles.wasm --emit cdylib --target wasm32-unknown-unknown)
blood run facets.bundle.main -- ../../build/particles.wasm ../../build/facets.wasm "$out/index.html"
cp ../../creatures/hoozap/inspiration.png "$out/inspiration.png"
