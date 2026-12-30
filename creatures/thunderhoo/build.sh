#!/bin/sh
# Builds the page of Thunderhoo into the folder given as the only argument.
set -eu
out=$1
cd "$(dirname "$0")"
mkdir -p "$out" ../../build
../../scripts.sh compile
blood build thunderhoo.root -o ../../build/thunderhoo.wasm --emit cdylib --target wasm32-unknown-unknown
blood run thunderhoo.bundle.main -- ../../build/thunderhoo.wasm "$out/index.html"
cp inspiration.png "$out/inspiration.png"
