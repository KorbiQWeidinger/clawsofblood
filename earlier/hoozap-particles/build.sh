#!/bin/sh
# Builds Hoozap's page into the folder given as the only argument.
set -eu
out=$1
cd "$(dirname "$0")"
mkdir -p "$out" ../../build
../../scripts.sh compile
blood build particles.root -o ../../build/particles.wasm --emit cdylib --target wasm32-unknown-unknown
blood run particles.bundle.main -- ../../build/particles.wasm "$out/index.html"
cp ../../creatures/hoozap/inspiration.png "$out/inspiration.png"
